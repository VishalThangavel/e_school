const mqtt = require('mqtt');
const { emitToRoles } = require('./socketService');

let client = null;
let mqttConnected = false;
let lastBrokerError = null;

/**
 * Initialize MQTT connection if MQTT_BROKER_URL is configured.
 * Otherwise operates explicitly in simulated IoT gateway mode while keeping
 * identical topic formatting and Socket.io telemetry broadcasts.
 */
function initMqtt() {
  const brokerUrl = (process.env.MQTT_BROKER_URL || '').trim();
  const prefix = process.env.MQTT_TOPIC_PREFIX || 'eschool360/rooms';

  if (!brokerUrl) {
    mqttConnected = false;
    console.log(
      '[MQTT] No MQTT_BROKER_URL configured — running in simulated IoT gateway mode (no physical hardware connected).'
    );
    return;
  }

  try {
    client = mqtt.connect(brokerUrl, {
      reconnectPeriod: 10000,
      connectTimeout: 5000,
    });

    client.on('connect', () => {
      mqttConnected = true;
      lastBrokerError = null;
      console.log(`[MQTT] Connected to external broker at ${brokerUrl}`);
      client.subscribe(`${prefix}/+/telemetry`);
    });

    client.on('message', (topic, messageBuffer) => {
      try {
        const payload = JSON.parse(messageBuffer.toString());
        emitToRoles(['admin', 'teacher'], 'classroom:telemetry', { topic, ...payload });
      } catch (err) {
        console.warn('[MQTT] Ignored malformed telemetry payload');
      }
    });

    client.on('error', (err) => {
      mqttConnected = false;
      lastBrokerError = err.message;
      console.warn(`[MQTT] Broker warning: ${err.message}`);
    });

    client.on('offline', () => {
      mqttConnected = false;
    });
  } catch (err) {
    mqttConnected = false;
    lastBrokerError = err.message;
    console.warn(`[MQTT] Initialization skipped: ${err.message}`);
  }
}

function publishDeviceCommand(roomCode, commandPayload) {
  const brokerUrl = (process.env.MQTT_BROKER_URL || '').trim();
  const prefix = process.env.MQTT_TOPIC_PREFIX || 'eschool360/rooms';
  const topic = `${prefix}/${roomCode.replace(/\s+/g, '_').toLowerCase()}/command`;
  const isRealBroker = Boolean(brokerUrl && client && mqttConnected);

  const envelope = {
    roomCode,
    topic,
    source: isRealBroker ? 'mqtt-broker' : 'simulation',
    hardwareDelivered: isRealBroker,
    timestamp: new Date().toISOString(),
    ...commandPayload,
  };

  if (isRealBroker) {
    client.publish(topic, JSON.stringify(envelope));
  }

  // Broadcast real-time update only to authorized staff dashboards
  emitToRoles(['admin', 'teacher'], 'classroom:deviceUpdated', envelope);
  return envelope;
}

function getMqttStatus() {
  const brokerUrl = (process.env.MQTT_BROKER_URL || '').trim();
  const configured = Boolean(brokerUrl);
  return {
    mode: configured ? 'mqtt-broker' : 'simulation',
    simulationActive: !configured,
    hardwareConnected: configured && mqttConnected,
    connected: configured ? mqttConnected : false,
    brokerUrl: configured ? brokerUrl : null,
    lastError: lastBrokerError,
  };
}

module.exports = { initMqtt, publishDeviceCommand, getMqttStatus };
