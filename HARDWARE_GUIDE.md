# PastelPrint Kiosk Hardware Integration Guide (Arduino Edition)

## ⚠️ CRITICAL PRECAUTIONS
1. **Voltage Separation**: The Hoppers, TB74, and Allan 1239A operate on **12V DC**. The Arduino operates on **5V**. Connecting 12V to Arduino pins will destroy it.
2. **Flyback Diodes**: You **must** install a 1N4007 diode across the Hopper motor terminals (cathode to positive).
3. **Common Ground**: Connect the GND of your 12V power supply to the Arduino GND.
4. **Logic Levels**: Arduino Uno/Mega are 5V logic. Most coin/bill acceptors are open-collector (pull-to-ground), which is safe for Arduino with `INPUT_PULLUP`.

## Component Connections (Arduino Uno/Mega)

### 1. Arduino Pin Mapping
| Component | Function | Arduino Pin | Logic |
|-----------|----------|-----------|-------|
| Allan 1239A | Coin Pulse | Pin 2 (INT0) | Input (Pull-up) |
| TB74 Bill | Bill Pulse | Pin 3 (INT1) | Input (Pull-up) |
| Reset Button| Manual Clear | Pin 4 | Input (Pull-up) |
| Hopper 1 (P5)| Motor Relay | Pin 5 | Output (High=On) |
| Hopper 1 (P5)| Optical Sense | Pin 6 | Input (Pull-up) |
| Hopper 2 (P1)| Motor Relay | Pin 7 | Output (High=On) |
| Hopper 2 (P1)| Optical Sense | Pin 8 | Input (Pull-up) |
| PC Comm | USB Serial | D0/D1 | 9600 Baud |

### 2. Physical Wiring Logic
- **Interrupts**: Coins and Bills use Pins 2 and 3 because they support hardware interrupts on the Arduino Uno.
- **Serial**: Standard USB cable to Raspberry Pi 4. baud rate set to 9600 for high stability with Arduino.
