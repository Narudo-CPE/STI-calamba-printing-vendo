/*
  PastelPrint Kiosk Controller - ESP32
  Handles: Allan 1239A (Pulse), TB74 (Bill Pulse), and 2x Hoppers
*/

#define PIN_COIN 14
#define PIN_BILL 12
#define PIN_HOPPER1_MOTOR 26
#define PIN_HOPPER1_SENSE 27
#define PIN_HOPPER2_MOTOR 25
#define PIN_HOPPER2_SENSE 33

volatile int credits = 0;
volatile int pulses = 0;
volatile int hopper1_count = 0;
volatile int hopper2_count = 0;

unsigned long lastPulseTime = 0;
const int pulseTimeout = 500; // ms to Wait for more pulses

void IRAM_ATTR onCoinPulse() {
  pulses++;
  lastPulseTime = millis();
}

void IRAM_ATTR onHopper1Sense() {
  hopper1_count++;
}

void setup() {
  Serial.begin(115200);
  
  pinMode(PIN_COIN, INPUT_PULLUP);
  pinMode(PIN_BILL, INPUT_PULLUP);
  pinMode(PIN_HOPPER1_MOTOR, OUTPUT);
  pinMode(PIN_HOPPER2_MOTOR, OUTPUT);
  pinMode(PIN_HOPPER1_SENSE, INPUT_PULLUP);
  
  attachInterrupt(digitalPinToInterrupt(PIN_COIN), onCoinPulse, FALLING);
  attachInterrupt(digitalPinToInterrupt(PIN_HOPPER1_SENSE), onHopper1Sense, FALLING);
  
  digitalWrite(PIN_HOPPER1_MOTOR, LOW);
  digitalWrite(PIN_HOPPER2_MOTOR, LOW);
}

void loop() {
  // Check if credit collection is complete
  if (pulses > 0 && (millis() - lastPulseTime > pulseTimeout)) {
    Serial.print("CREDIT_ADDED:");
    Serial.println(pulses);
    pulses = 0;
  }

  // Handle serial commands from Pi (e.g., "DISPENSE:5")
  if (Serial.available()) {
    String cmd = Serial.readStringUntil('\n');
    if (cmd.startsWith("DISPENSE:")) {
      int amount = cmd.substring(9).toInt();
      dispenseChange(amount);
    }
  }
}

void dispenseChange(int amount) {
  hopper1_count = 0;
  digitalWrite(PIN_HOPPER1_MOTOR, HIGH); 
  
  unsigned long startTime = millis();
  while(hopper1_count < amount) {
    if (millis() - startTime > 10000) break; // Timeout after 10s
    delay(10);
  }
  
  digitalWrite(PIN_HOPPER1_MOTOR, LOW);
  Serial.print("CHANGE_DISPENSED:");
  Serial.println(hopper1_count);
}
