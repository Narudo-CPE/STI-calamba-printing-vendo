/*
ESP32 SLAVE FIRMWARE
Hardware: ESP32
Module: ICT TB74 Bill Acceptor (Pulse Mode), Coin Acceptor (Pulse Mode)
Actuators: 2x Coin Hoppers (via Relays or Mosfets)
*/

#include <Arduino.h>

// PIN CONFIGURATION
const int PIN_BILL_ACCEPTOR = 18;  // TB74 Pulse Pin
const int PIN_COIN_ACCEPTOR = 19;  // Coin Pulse Pin
const int PIN_HOPPER_5 = 25;       // Relay for 5-peso hopper
const int PIN_HOPPER_1 = 26;       // Relay for 1-peso hopper
const int PIN_HOPPER_5_SENSOR = 32; // Optical sensor for hopper 5
const int PIN_HOPPER_1_SENSOR = 33; // Optical sensor for hopper 1

volatile int billPulses = 0;
volatile int coinPulses = 0;
unsigned long lastPulseTime = 0;

void IRAM_ATTR onBillPulse() { billPulses++; lastPulseTime = millis(); }
void IRAM_ATTR onCoinPulse() { coinPulses++; lastPulseTime = millis(); }

void setup() {
  Serial.begin(115200);
  
  pinMode(PIN_BILL_ACCEPTOR, INPUT_PULLUP);
  pinMode(PIN_COIN_ACCEPTOR, INPUT_PULLUP);
  pinMode(PIN_HOPPER_5, OUTPUT);
  pinMode(PIN_HOPPER_1, OUTPUT);
  pinMode(PIN_HOPPER_5_SENSOR, INPUT_PULLUP);
  pinMode(PIN_HOPPER_1_SENSOR, INPUT_PULLUP);
  
  digitalWrite(PIN_HOPPER_5, LOW);
  digitalWrite(PIN_HOPPER_1, LOW);
  
  attachInterrupt(digitalPinToInterrupt(PIN_BILL_ACCEPTOR), onBillPulse, FALLING);
  attachInterrupt(digitalPinToInterrupt(PIN_COIN_ACCEPTOR), onCoinPulse, FALLING);
  
  Serial.println("STATUS:READY");
}

void dispense(int pin, int sensorPin, int count) {
  for(int i = 0; i < count; i++) {
    digitalWrite(pin, HIGH); // Turn on motor
    unsigned long startTime = millis();
    bool dispensed = false;
    
    // Wait for optical sensor trigger (coin breakout)
    // Adjust logic based on if your sensor is Active HIGH or LOW
    while(millis() - startTime < 5000) { // 5s timeout safety
      if(digitalRead(sensorPin) == LOW) {
        delay(50); // Debounce
        dispensed = true;
        break;
      }
    }
    
    digitalWrite(pin, LOW); // Turn off motor
    if(!dispensed) {
      Serial.println("ERROR:HOPPER_STUCK");
      return;
    }
    delay(200); // Wait between coins
  }
}

void loop() {
  // Logic to process pulses into monetary values
  // Assuming 1 pulse = 1 peso for coins, and TB74 configured accordingly
  if(billPulses > 0 && millis() - lastPulseTime > 200) {
    // Process Bill pulses
    // TB74 usually gives 2 pulses for 20pesos, 5 for 50 etc. Adjust multiplier!
    int value = billPulses * 1; // Change mapping as per your TB74 config
    Serial.print("INSERTED:");
    Serial.println(value);
    billPulses = 0;
  }
  
  if(coinPulses > 0 && millis() - lastPulseTime > 200) {
    int value = coinPulses * 1; // 1 Pulse = 1 Peso
    Serial.print("INSERTED:");
    Serial.println(value);
    coinPulses = 0;
  }

  // Check for commands from Pi
  if(Serial.available() > 0) {
    String cmd = Serial.readStringUntil('\n');
    cmd.trim();
    
    if(cmd.startsWith("DISPENSE_5:")) {
      int count = cmd.substring(11).toInt();
      dispense(PIN_HOPPER_5, PIN_HOPPER_5_SENSOR, count);
    } 
    else if(cmd.startsWith("DISPENSE_1:")) {
      int count = cmd.substring(11).toInt();
      dispense(PIN_HOPPER_1, PIN_HOPPER_1_SENSOR, count);
    }
  }
}
