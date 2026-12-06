#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>
#include "DHT.h"

// ZERIE67 SMART ROOM — ESP32 WROOM-32
// Existing wiring:
// DHT11 data GPIO 4; RGB red GPIO 26, green GPIO 27, blue GPIO 25.
// Libraries: DHT sensor library (Adafruit), Adafruit Unified Sensor,
// ArduinoJson (Benoit Blanchon).

const char* ssid = "Martin Stole_2.4G";
const char* password = "YOUR_WIFI_PASSWORD";

const char* SUPABASE_URL = "https://tqqtvxeiceqonsmaakup.supabase.co";
const char* SUPABASE_KEY = "sb_publishable_cSZwH1ucuZ0GPRnZ42YcBA_e63vLcK3"; // public publishable key only

#define DHTPIN 4
#define DHTTYPE DHT11
DHT dht(DHTPIN, DHTTYPE);

#define RED_PIN 26
#define GREEN_PIN 27
#define BLUE_PIN 25

const unsigned long SENSOR_INTERVAL = 5000;
const unsigned long COMMAND_INTERVAL = 2000;
unsigned long lastSensor = 0;
unsigned long lastCommand = 0;
String lastCommandStamp = "";

void setLED(String colour, bool isOn) {
  digitalWrite(RED_PIN, LOW);
  digitalWrite(GREEN_PIN, LOW);
  digitalWrite(BLUE_PIN, LOW);
  if (!isOn) {
    Serial.println("LED: OFF");
    return;
  }
  colour.toUpperCase();
  if (colour == "RED") digitalWrite(RED_PIN, HIGH);
  else if (colour == "GREEN") digitalWrite(GREEN_PIN, HIGH);
  else if (colour == "BLUE") digitalWrite(BLUE_PIN, HIGH);
  else {
    Serial.println("LED: unknown colour; switched OFF");
    return;
  }
  Serial.print("LED: "); Serial.println(colour);
}

void sendSensorReading() {
  float humidity = dht.readHumidity();
  float temperature = dht.readTemperature();

  Serial.println();
  Serial.println("----- SENSOR DATA -----");
  if (isnan(humidity) || isnan(temperature)) {
    Serial.println("Sensor reading failed; not uploaded.");
    return;
  }

  StaticJsonDocument<160> doc;
  doc["temperature"] = temperature;
  doc["humidity"] = humidity;
  String body;
  serializeJson(doc, body);

  WiFiClientSecure client;
  client.setInsecure(); // Prototype only; production should validate TLS certificates.
  HTTPClient http;
  http.setTimeout(8000);
  String url = String(SUPABASE_URL) + "/rest/v1/sensor_data";
  if (!http.begin(client, url)) {
    Serial.println("Could not start HTTPS connection.");
    return;
  }
  http.addHeader("apikey", SUPABASE_KEY);
  http.addHeader("Authorization", String("Bearer ") + SUPABASE_KEY);
  http.addHeader("Content-Type", "application/json");
  http.addHeader("Prefer", "return=minimal");

  int code = http.POST(body);
  Serial.print("Supabase sensor upload HTTP: ");
  Serial.println(code);
  if (code < 200 || code >= 300) Serial.println(http.getString());
  http.end();

  Serial.print("Temperature: "); Serial.print(temperature); Serial.println(" C");
  Serial.print("Humidity: "); Serial.print(humidity); Serial.println(" %");
  Serial.println("-----------------------");
}

void checkLedCommand() {
  WiFiClientSecure client;
  client.setInsecure(); // Prototype only; production should validate TLS certificates.
  HTTPClient http;
  http.setTimeout(8000);
  String url = String(SUPABASE_URL) +
    "/rest/v1/led_control?select=is_on,color,updated_at&id=eq.1&limit=1";
  if (!http.begin(client, url)) {
    Serial.println("Could not start LED command connection.");
    return;
  }
  http.addHeader("apikey", SUPABASE_KEY);
  http.addHeader("Authorization", String("Bearer ") + SUPABASE_KEY);
  int code = http.GET();

  if (code == 200) {
    String payload = http.getString();
    StaticJsonDocument<384> doc;
    DeserializationError err = deserializeJson(doc, payload);
    if (!err && doc.is<JsonArray>() && doc.size() > 0) {
      JsonObject row = doc[0];
      String stamp = row["updated_at"] | "";
      if (stamp != lastCommandStamp) {
        bool isOn = row["is_on"] | false;
        String colour = row["color"] | "OFF";
        setLED(colour, isOn);
        lastCommandStamp = stamp;
      }
    } else if (err) {
      Serial.print("LED JSON error: ");
      Serial.println(err.c_str());
    }
  } else {
    Serial.print("Supabase LED read HTTP: ");
    Serial.println(code);
    if (code > 0) Serial.println(http.getString());
  }
  http.end();
}

void setup() {
  Serial.begin(115200);
  pinMode(RED_PIN, OUTPUT);
  pinMode(GREEN_PIN, OUTPUT);
  pinMode(BLUE_PIN, OUTPUT);
  setLED("OFF", false);
  dht.begin();

  Serial.println();
  Serial.println("================================");
  Serial.println("       ZERIE67 SMART ROOM");
  Serial.println("================================");

  WiFi.begin(ssid, password);
  Serial.print("Connecting to WiFi");
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println();
  Serial.println("WIFI CONNECTED!");
  Serial.print("IP ADDRESS: ");
  Serial.println(WiFi.localIP());
  Serial.println("Supabase sensor upload + LED polling enabled.");
}

void loop() {
  if (WiFi.status() != WL_CONNECTED) {
    static unsigned long lastReconnect = 0;
    if (millis() - lastReconnect >= 5000) {
      lastReconnect = millis();
      Serial.println("WiFi disconnected; reconnecting...");
      WiFi.reconnect();
    }
    delay(10);
    return;
  }

  unsigned long now = millis();
  if (now - lastSensor >= SENSOR_INTERVAL) {
    lastSensor = now;
    sendSensorReading();
  }
  if (now - lastCommand >= COMMAND_INTERVAL) {
    lastCommand = now;
    checkLedCommand();
  }
  delay(10);
}
