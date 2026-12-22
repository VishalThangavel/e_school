const Classroom = require('../models/Classroom');
const DeviceEvent = require('../models/DeviceEvent');
const ActivityLog = require('../models/ActivityLog');
const Notification = require('../models/Notification');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { publishDeviceCommand, getMqttStatus } = require('../services/mqttService');
const { emitToRoles } = require('../services/socketService');
const { getTeacherScope } = require('../utils/scopeHelper');

async function ensureClassroomCommandAuthorized(user, classroom) {
  if (user.role === 'admin') return;
  if (user.role !== 'teacher') {
    throw new AppError('Only administrators and authorized faculty may control classroom devices.', 403);
  }
  const scope = await getTeacherScope(user);
  const idMatch = scope.classroomIds.includes(classroom._id.toString());
  const gradeMatch = scope.classLabels.includes(classroom.assignedGrade);
  if (!idMatch && !gradeMatch) {
    throw new AppError(
      `You are not authorized to issue device commands for ${classroom.roomCode} (${classroom.assignedGrade}).`,
      403
    );
  }
}

// GET /api/classrooms
exports.getClassrooms = asyncHandler(async (req, res) => {
  const { status, search } = req.query;
  const query = {};
  if (status && status !== 'All') query.status = status;
  if (search) {
    query.$or = [
      { roomCode: { $regex: search, $options: 'i' } },
      { name: { $regex: search, $options: 'i' } },
      { assignedGrade: { $regex: search, $options: 'i' } },
    ];
  }

  let classrooms = await Classroom.find(query).sort({ roomCode: 1 }).lean();

  // Annotate whether the current user can control each room
  if (req.user.role === 'admin') {
    classrooms = classrooms.map((c) => ({ ...c, canControl: true }));
  } else if (req.user.role === 'teacher') {
    const scope = await getTeacherScope(req.user);
    classrooms = classrooms.map((c) => ({
      ...c,
      canControl:
        scope.classroomIds.includes(c._id.toString()) ||
        scope.classLabels.includes(c.assignedGrade),
    }));
  } else {
    classrooms = classrooms.map((c) => ({ ...c, canControl: false }));
  }

  res.json({
    success: true,
    count: classrooms.length,
    mqtt: getMqttStatus(),
    data: classrooms,
  });
});

// GET /api/classrooms/:id
exports.getClassroomById = asyncHandler(async (req, res) => {
  const classroom = await Classroom.findById(req.params.id).lean();
  if (!classroom) throw new AppError('Classroom not found.', 404);

  const events = await DeviceEvent.find({ classroom: classroom._id })
    .sort({ createdAt: -1 })
    .limit(25)
    .lean();

  res.json({
    success: true,
    mqtt: getMqttStatus(),
    data: { ...classroom, events },
  });
});

// GET /api/classrooms/:id/events
exports.getClassroomEvents = asyncHandler(async (req, res) => {
  const classroom = await Classroom.findById(req.params.id).select('_id roomCode').lean();
  if (!classroom) throw new AppError('Classroom not found.', 404);

  const events = await DeviceEvent.find({ classroom: classroom._id })
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();

  res.json({ success: true, count: events.length, data: events });
});

// POST /api/classrooms
exports.createClassroom = asyncHandler(async (req, res) => {
  const { roomCode, name, building, capacity, assignedGrade, smartEnabled, temperature } = req.body;
  const classroom = await Classroom.create({
    roomCode,
    name,
    building: building || 'Academic Block A',
    capacity: capacity || 40,
    assignedGrade: assignedGrade || 'Grade 10-A',
    smartEnabled: smartEnabled !== undefined ? Boolean(smartEnabled) : true,
    temperature: temperature || 22,
  });

  await ActivityLog.create({
    action: `Smart classroom ${classroom.name} registered.`,
    category: 'iot',
    actorName: req.user.name,
    actorRole: req.user.role,
  });

  res.status(201).json({ success: true, data: classroom });
});

// PUT /api/classrooms/:id
exports.updateClassroom = asyncHandler(async (req, res) => {
  const whitelist = [
    'roomCode',
    'name',
    'building',
    'capacity',
    'currentOccupancy',
    'assignedGrade',
    'smartEnabled',
    'inSession',
    'status',
    'gatewayOnline',
  ];
  const updates = {};
  whitelist.forEach((field) => {
    if (req.body[field] !== undefined) updates[field] = req.body[field];
  });

  if (updates.status === 'Offline') {
    updates.gatewayOnline = false;
  } else if (updates.status === 'Online' && updates.gatewayOnline === undefined) {
    updates.gatewayOnline = true;
  }

  const classroom = await Classroom.findByIdAndUpdate(req.params.id, updates, {
    new: true,
    runValidators: true,
  });
  if (!classroom) throw new AppError('Classroom not found.', 404);

  const mqttStatus = getMqttStatus();
  const event = await DeviceEvent.create({
    classroom: classroom._id,
    roomCode: classroom.roomCode,
    action: `Classroom configuration updated (${classroom.status})`,
    source: mqttStatus.hardwareConnected ? 'mqtt-broker' : 'simulation',
    status: classroom.gatewayOnline ? 'acknowledged' : 'offline',
    details: `Gateway ${classroom.gatewayOnline ? 'Online' : 'Offline'}, Class ${classroom.assignedGrade}`,
    actor: req.user._id,
    actorName: req.user.name,
    actorRole: req.user.role,
  });

  emitToRoles(['admin', 'teacher'], 'classroom:deviceUpdated', {
    classroomId: classroom._id,
    classroom,
    event,
    updatedBy: req.user.name,
  });

  res.json({ success: true, data: classroom });
});

// PATCH /api/classrooms/:id/devices
exports.updateClassroomDevices = asyncHandler(async (req, res) => {
  const classroom = await Classroom.findById(req.params.id);
  if (!classroom) throw new AppError('Classroom not found.', 404);

  await ensureClassroomCommandAuthorized(req.user, classroom);

  const mqttStatus = getMqttStatus();
  if (!classroom.gatewayOnline || classroom.status === 'Offline') {
    await DeviceEvent.create({
      classroom: classroom._id,
      roomCode: classroom.roomCode,
      action: 'Device command rejected (Gateway Offline)',
      source: mqttStatus.hardwareConnected ? 'mqtt-broker' : 'simulation',
      status: 'offline',
      details: 'Command blocked because classroom IoT gateway is currently offline.',
      actor: req.user._id,
      actorName: req.user.name,
      actorRole: req.user.role,
    });
    throw new AppError(
      `${classroom.roomCode} gateway is currently offline. Restore gateway connectivity before issuing commands.`,
      409
    );
  }

  const { temperature, energyProfile, status, devices, inSession, currentOccupancy } = req.body;
  const changes = [];

  if (temperature !== undefined) {
    classroom.temperature = Math.min(32, Math.max(16, Number(temperature)));
    changes.push(`Temp ${classroom.temperature}°C`);
  }
  if (energyProfile) {
    classroom.energyProfile = energyProfile;
    changes.push(`Profile ${energyProfile}`);
  }
  if (status) {
    classroom.status = status;
    changes.push(`Status ${status}`);
  }
  if (inSession !== undefined) classroom.inSession = Boolean(inSession);
  if (currentOccupancy !== undefined) classroom.currentOccupancy = Number(currentOccupancy);

  if (devices) {
    if (devices.lights) {
      if (devices.lights.isOn !== undefined) {
        classroom.devices.lights.isOn = Boolean(devices.lights.isOn);
        changes.push(`Lights ${classroom.devices.lights.isOn ? 'ON' : 'OFF'}`);
      }
      if (devices.lights.brightness !== undefined) {
        classroom.devices.lights.brightness = Math.min(
          100,
          Math.max(0, Number(devices.lights.brightness))
        );
        changes.push(`Brightness ${classroom.devices.lights.brightness}%`);
      }
    }
    if (devices.fan) {
      if (devices.fan.isOn !== undefined) {
        classroom.devices.fan.isOn = Boolean(devices.fan.isOn);
        changes.push(`Fans ${classroom.devices.fan.isOn ? 'ON' : 'OFF'}`);
      }
      if (devices.fan.speed) {
        classroom.devices.fan.speed = devices.fan.speed;
        changes.push(`Fan Speed ${devices.fan.speed}`);
      }
    }
    if (devices.projector) {
      if (devices.projector.isOn !== undefined) {
        classroom.devices.projector.isOn = Boolean(devices.projector.isOn);
        changes.push(`Projector ${classroom.devices.projector.isOn ? 'ON' : 'OFF'}`);
      }
      if (devices.projector.inputSource) {
        classroom.devices.projector.inputSource = devices.projector.inputSource;
        changes.push(`Input ${devices.projector.inputSource}`);
      }
    }
    if (devices.smartBoard) {
      if (devices.smartBoard.isOnline !== undefined) {
        classroom.devices.smartBoard.isOnline = Boolean(devices.smartBoard.isOnline);
        changes.push(`Smart Board ${classroom.devices.smartBoard.isOnline ? 'Online' : 'Offline'}`);
      }
      if (devices.smartBoard.touchActive !== undefined) {
        classroom.devices.smartBoard.touchActive = Boolean(devices.smartBoard.touchActive);
      }
    }
  }

  classroom.lastTelemetryAt = new Date();
  await classroom.save();

  const envelope = publishDeviceCommand(classroom.roomCode, {
    classroomId: classroom._id,
    classroom,
    updatedBy: req.user.name,
  });

  const summaryText = changes.length > 0 ? changes.join(', ') : 'Device state updated';
  const event = await DeviceEvent.create({
    classroom: classroom._id,
    roomCode: classroom.roomCode,
    action: summaryText,
    source: envelope.source,
    topic: envelope.topic,
    status: 'acknowledged',
    details: `${envelope.source === 'mqtt-broker' ? 'Delivered via MQTT broker' : 'Simulated gateway command'} by ${req.user.name}`,
    actor: req.user._id,
    actorName: req.user.name,
    actorRole: req.user.role,
  });

  await ActivityLog.create({
    action: `${classroom.roomCode} IoT controls updated by ${req.user.name} (${summaryText}).`,
    category: 'iot',
    actorName: req.user.name,
    actorRole: req.user.role,
  });

  if (classroom.status === 'Maintenance') {
    const notif = await Notification.create({
      title: `${classroom.roomCode} Maintenance Mode`,
      message: `${classroom.name} flagged for maintenance by ${req.user.name}.`,
      category: 'iot',
      severity: 'warning',
      targetRoles: ['admin', 'teacher'],
      createdBy: req.user._id,
      authorName: req.user.name,
    });
    emitToRoles(['admin', 'teacher'], 'notification:new', notif);
  }

  res.json({ success: true, data: classroom, event });
});

// POST /api/classrooms/:id/preset
exports.applyPreset = asyncHandler(async (req, res) => {
  const { preset } = req.body;
  const classroom = await Classroom.findById(req.params.id);
  if (!classroom) throw new AppError('Classroom not found.', 404);

  await ensureClassroomCommandAuthorized(req.user, classroom);

  if (!classroom.gatewayOnline || classroom.status === 'Offline') {
    throw new AppError(
      `${classroom.roomCode} gateway is currently offline. Preset cannot be applied.`,
      409
    );
  }

  if (preset === 'Eco Auto') {
    classroom.energyProfile = 'Eco Auto';
    classroom.temperature = 23;
    classroom.devices.lights = { isOn: true, brightness: 70 };
    classroom.devices.fan = { isOn: true, speed: 'Low' };
    classroom.devices.projector.isOn = false;
    classroom.status = 'Online';
  } else if (preset === 'Lecture') {
    classroom.energyProfile = 'Lecture';
    classroom.temperature = 22;
    classroom.devices.lights = { isOn: true, brightness: 85 };
    classroom.devices.fan = { isOn: true, speed: 'Medium' };
    classroom.devices.projector.isOn = true;
    classroom.devices.smartBoard.isOnline = true;
    classroom.status = 'Online';
  } else if (preset === 'Standby') {
    classroom.energyProfile = 'Standby';
    classroom.devices.lights = { isOn: false, brightness: 0 };
    classroom.devices.fan = { isOn: false, speed: 'Low' };
    classroom.devices.projector.isOn = false;
  } else {
    throw new AppError('Preset must be Eco Auto, Lecture, or Standby.', 400);
  }

  classroom.lastTelemetryAt = new Date();
  await classroom.save();

  const envelope = publishDeviceCommand(classroom.roomCode, {
    classroomId: classroom._id,
    classroom,
    preset,
    updatedBy: req.user.name,
  });

  const event = await DeviceEvent.create({
    classroom: classroom._id,
    roomCode: classroom.roomCode,
    action: `Applied "${preset}" preset`,
    source: envelope.source,
    topic: envelope.topic,
    status: 'acknowledged',
    details: `Lights ${classroom.devices.lights.isOn ? `${classroom.devices.lights.brightness}%` : 'OFF'}, Temp ${classroom.temperature}°C`,
    actor: req.user._id,
    actorName: req.user.name,
    actorRole: req.user.role,
  });

  res.json({ success: true, data: classroom, event });
});

// DELETE /api/classrooms/:id
exports.deleteClassroom = asyncHandler(async (req, res) => {
  const classroom = await Classroom.findByIdAndDelete(req.params.id);
  if (!classroom) throw new AppError('Classroom not found.', 404);
  await DeviceEvent.deleteMany({ classroom: req.params.id });
  res.json({ success: true, message: 'Classroom deleted.' });
});
