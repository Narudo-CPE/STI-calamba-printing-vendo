/*
  PastelPrint Kiosk Controller - INTEGRATED
  - Coin/Bill Acceptance (Accumulating)
  - Change Dispensing (2 Hoppers)
  - Physical Reset Button
*/

const byte billPin = 3;
const byte coinPin = 2;
const byte resetBtnPin = 4; // User Reset Button

// Hopper 1 (P5 Coins)
const byte h5Motor = 5;
const byte h5Sense = 6;
// Hopper 2 (P1 Coins)
const byte h1Motor = 7;
const byte h1Sense = 8;

volatile unsigned int coinPulseCount = 0;
volatile unsigned int billPulseCount = 0;
volatile unsigned long lastPulseTime = 0;
const unsigned long pulseDebounce = 30; // Faster debounce for coins
const unsigned long PULSE_TIMEOUT = 800; // Wait 0.8s for pulses to end

unsigned int totalAmount = 0;

void setup() {
  Serial.begin(9600);
  
  pinMode(billPin, INPUT_PULLUP);
  pinMode(coinPin, INPUT_PULLUP);
  pinMode(resetBtnPin, INPUT_PULLUP);

  pinMode(h5Motor, OUTPUT);
  pinMode(h5Sense, INPUT_PULLUP);
  pinMode(h1Motor, OUTPUT);
  pinMode(h1Sense, INPUT_PULLUP);

  digitalWrite(h5Motor, LOW);
  digitalWrite(h1Motor, LOW);

  attachInterrupt(digitalPinToInterrupt(billPin), billPulseISR, FALLING);
  attachInterrupt(digitalPinToInterrupt(coinPin), coinPulseISR, FALLING);
  
  Serial.println("SYSTEM:READY");
}

void loop() {
  // 1. Manual Reset Button
  if (digitalRead(resetBtnPin) == LOW) {
    resetCredits();
    delay(300);
  }

  // 2. Serial Commands
  if (Serial.available()) {
    String cmd = Serial.readStringUntil('\n');
    cmd.trim();
    if (cmd == "RESET") {
      resetCredits();
    } else if (cmd.startsWith("DISPENSE:")) {
      int amount = cmd.substring(9).toInt();
      dispenseLogic(amount);
    }
  }

  // 3. Process Pulses
  unsigned long now = millis();
  if ((coinPulseCount > 0 || billPulseCount > 0) && (now - lastPulseTime > PULSE_TIMEOUT)) {
    noInterrupts();
    unsigned int cPulses = coinPulseCount;
    unsigned int bPulses = billPulseCount;
    coinPulseCount = 0;
    billPulseCount = 0;
    interrupts();

    // CALIBRATION:
    // Coin pulses are usually 1 pulse per P1 value (P5 = 5 pulses).
    // Bill pulses are usually 1 pulse per P10 value (P20 = 2 pulses).
    int amountAdded = (cPulses * 1) + (bPulses * 10);
    totalAmount += amountAdded;

    Serial.print("CREDIT_ADDED:");
    Serial.println(amountAdded);
    Serial.print("TOTAL:");
    Serial.println(totalAmount);
  }
}

void resetCredits() {
  totalAmount = 0;
  Serial.println("RESET_CONFIRMED");
}

void dispenseLogic(int total) {
  int p5 = total / 5;
  int p1 = total % 5;

  if (p5 > 0) runHopper(h5Motor, h5Sense, p5);
  if (p1 > 0) runHopper(h1Motor, h1Sense, p1);

  Serial.println("DISPENSE_COMPLETE");
}

void runHopper(int motorPin, int sensePin, int count) {
  int dispensed = 0;
  unsigned long start = millis();
  digitalWrite(motorPin, HIGH);
  
  while(dispensed < count) {
    if (digitalRead(sensePin) == LOW) {
      dispensed++;
      delay(80); 
      while(digitalRead(sensePin) == LOW && (millis() - start < 15000));
    }
    if (millis() - start > 15000) break; // Safety timeout
  }
  digitalWrite(motorPin, LOW);
  delay(500);
}

void billPulseISR() {
  unsigned long currentTime = millis();
  if (currentTime - lastPulseTime > pulseDebounce) {
    billPulseCount++;
    lastPulseTime = currentTime;
  }
}

void coinPulseISR() {
  unsigned long currentTime = millis();
  if (currentTime - lastPulseTime > pulseDebounce) {
    coinPulseCount++;
    lastPulseTime = currentTime;
  }
}
