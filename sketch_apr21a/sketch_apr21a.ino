#include <WiFi.h>
#include <WebSocketsServer.h>

// --- WIFI & NETWORK CONFIGURATION ---
const char* ssid = "YOUR_WIFI_SSID";         // <-- CHANGE THIS
const char* password = "YOUR_WIFI_PASSWORD"; // <-- CHANGE THIS

// Set a Static IP so the App always knows where to connect
IPAddress local_IP(192, 168, 1, 200); // The Wheelchair's IP
IPAddress gateway(192, 168, 1, 1);    // <-- CHANGE THIS to your Router's IP
IPAddress subnet(255, 255, 255, 0);

// --- PIN DEFINITIONS ---
// Motor Driver 1 (Front)
#define F_IN1 12
#define F_IN2 13
#define F_IN3 14
#define F_IN4 27

// Motor Driver 2 (Rear)
#define R_IN1 18
#define R_IN2 19
#define R_IN3 21
#define R_IN4 22

// Physical Controls
#define JOY_X 34
#define JOY_Y 35
#define EM_STOP_PIN 15

// Audio Pins (For future VoIP implementation)
#define MIC_PIN 32
#define SPEAKER_PIN 25

// Joystick Thresholds
const int UP_THRESHOLD = 3000;
const int DOWN_THRESHOLD = 1000;
const int RIGHT_THRESHOLD = 3000;
const int LEFT_THRESHOLD = 1000;

// --- GLOBAL STATE ---
WebSocketsServer webSocket = WebSocketsServer(81);
volatile bool isEmergency = false;
unsigned long lastAppCommandTime = 0;
const int APP_TIMEOUT = 500; // MS before falling back to joystick

// --- EMERGENCY INTERRUPT ---
void IRAM_ATTR handleEmergency() {
  isEmergency = true;
}

// --- WEBSOCKET EVENT HANDLER ---
void webSocketEvent(uint8_t num, WStype_t type, uint8_t * payload, size_t length) {
  if (type == WStype_TEXT) {
    String msg = (char*)payload;
    lastAppCommandTime = millis(); // Register that the app is in control

    if (msg == "FORWARD") moveForward();
    else if (msg == "BACKWARD") moveBackward();
    else if (msg == "LEFT") turnLeft();
    else if (msg == "RIGHT") turnRight();
    else if (msg == "STOP") stopMotors();
    
    // Placeholder for future audio streaming payload
    else if (msg.startsWith("AUDIO:")) {
       // Audio decode logic goes here
    }
  }
}

void setup() {
  Serial.begin(115200);

  // Initialize Pins
  pinMode(F_IN1, OUTPUT); pinMode(F_IN2, OUTPUT);
  pinMode(F_IN3, OUTPUT); pinMode(F_IN4, OUTPUT);
  pinMode(R_IN1, OUTPUT); pinMode(R_IN2, OUTPUT);
  pinMode(R_IN3, OUTPUT); pinMode(R_IN4, OUTPUT);
  
  pinMode(EM_STOP_PIN, INPUT_PULLUP);
  attachInterrupt(digitalPinToInterrupt(EM_STOP_PIN), handleEmergency, FALLING);

  // Configure Static IP & Connect to Wi-Fi
  if (!WiFi.config(local_IP, gateway, subnet)) {
    Serial.println("Static IP Failed to configure");
  }
  WiFi.begin(ssid, password);
  Serial.print("Connecting to WiFi");
  while (WiFi.status() != WL_CONNECTED) {
    delay(500); Serial.print(".");
  }
  Serial.println("\nConnected! App should connect to: ws://" + WiFi.localIP().toString() + ":81");

  // Start WebSocket Server
  webSocket.begin();
  webSocket.onEvent(webSocketEvent);
  stopMotors();
}

void loop() {
  webSocket.loop(); // Must be called continuously

  // 1. Handle Emergency State
  if (isEmergency) {
    stopMotors();
    webSocket.broadcastTXT("EMERGENCY_TRIGGERED"); // Ping the app
    
    // Future audio loop runs here to prevent motors from restarting
    delay(50); 
    return; // Skip the rest of the loop
  }

  // 2. Dual Control: Fallback to Joystick if App is idle
  if (millis() - lastAppCommandTime > APP_TIMEOUT) {
    int xVal = analogRead(JOY_X);
    int yVal = analogRead(JOY_Y);

    if (yVal > UP_THRESHOLD) moveForward();
    else if (yVal < DOWN_THRESHOLD) moveBackward();
    else if (xVal > RIGHT_THRESHOLD) turnRight();
    else if (xVal < LEFT_THRESHOLD) turnLeft();
    else stopMotors();
  }
}

// --- MOTOR MOVEMENT LOGIC ---
void moveForward() {
  digitalWrite(F_IN1, HIGH); digitalWrite(F_IN2, LOW);
  digitalWrite(F_IN3, HIGH); digitalWrite(F_IN4, LOW);
  digitalWrite(R_IN1, HIGH); digitalWrite(R_IN2, LOW);
  digitalWrite(R_IN3, HIGH); digitalWrite(R_IN4, LOW);
}
void moveBackward() {
  digitalWrite(F_IN1, LOW); digitalWrite(F_IN2, HIGH);
  digitalWrite(F_IN3, LOW); digitalWrite(F_IN4, HIGH);
  digitalWrite(R_IN1, LOW); digitalWrite(R_IN2, HIGH);
  digitalWrite(R_IN3, LOW); digitalWrite(R_IN4, HIGH);
}
void turnRight() {
  digitalWrite(F_IN1, HIGH); digitalWrite(F_IN2, LOW);
  digitalWrite(F_IN3, LOW);  digitalWrite(F_IN4, HIGH);
  digitalWrite(R_IN1, HIGH); digitalWrite(R_IN2, LOW);
  digitalWrite(R_IN3, LOW);  digitalWrite(R_IN4, HIGH);
}
void turnLeft() {
  digitalWrite(F_IN1, LOW);  digitalWrite(F_IN2, HIGH);
  digitalWrite(F_IN3, HIGH); digitalWrite(F_IN4, LOW);
  digitalWrite(R_IN1, LOW);  digitalWrite(R_IN2, HIGH);
  digitalWrite(R_IN3, HIGH); digitalWrite(R_IN4, LOW);
}
void stopMotors() {
  digitalWrite(F_IN1, LOW); digitalWrite(F_IN2, LOW);
  digitalWrite(F_IN3, LOW); digitalWrite(F_IN4, LOW);
  digitalWrite(R_IN1, LOW); digitalWrite(R_IN2, LOW);
  digitalWrite(R_IN3, LOW); digitalWrite(R_IN4, LOW);
}