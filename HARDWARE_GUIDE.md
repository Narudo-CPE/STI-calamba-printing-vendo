# PastelPrint Kiosk Hardware Integration Guide

## ⚠️ CRITICAL PRECAUTIONS
1. **Voltage Separation**: The Hoppers, TB74, and Allan 1239A operate on **12V DC**. The ESP32 and Raspberry Pi operate on **3.3V/5V**. Connecting 12V to the Pi/ESP32 GPIO directly will permanently destroy them.
2. **Flyback Diodes**: You **must** install a 1N4007 diode across the Hopper motor terminals (cathode to positive) to suppress inductive spikes.
3. **Common Ground**: Connect the GND of your 12V power supply to the GND of the ESP32 and Pi.
4. **Optoisolation**: Use optocouplers (like PC817) between the Coin Acceptor/Bill Acceptor pulse lines and the ESP32 pins.

## Component Connections

### 1. ESP32 Pin Mapping
| Component | Function | ESP32 Pin | Logic |
|-----------|----------|-----------|-------|
| Allan 1239A | Coin Pulse | GPIO 14 | Input (Pull-up) |
| TB74 Bill | Bill Pulse | GPIO 12 | Input (Pull-up) |
| Hopper 1 | Motor Relay | GPIO 26 | Output (High=On) |
| Hopper 1 | Optical Sensor| GPIO 27 | Input (Interrupt) |
| Hopper 2 | Motor Relay | GPIO 25 | Output (High=On) |
| Hopper 2 | Optical Sensor| GPIO 33 | Input (Interrupt) |
| PC Communication| USB Serial | VCP | 115200 Baud |

### 2. Physical Wiring Logic
- **Allan 1239A**: Set to "NO" (Normally Open) and "Fast" pulse. Use a 10k resistor pull-up if not using internal ESP32 pull-ups.
- **TB74**: Set to "Pulse Mode". Ensure the pulse width matches the ESP32 debounce logic (standard 50ms).
- **Hoppers**: The ESP32 drives a transistor or relay module which then triggers the 12V Hopper motor. The Optical sensor pin on the hopper should go to the ESP32 interrupt pin.

## 3. Power Schematic (Suggested)
- **12V 10A PSU**: Main power for Hoppers and Acceptors.
- **LM2596 Buck Converter**: Step 12V down to 5V to power the Pi 4 and ESP32.
- **Pi 4 USB**: Connect to ESP32 via USB Cable for data and power.
