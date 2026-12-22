import { useCallback, useEffect, useState } from 'react';
import api, { getApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../context/ToastContext';
import Badge from '../components/ui/Badge';
import LoadingSpinner from '../components/ui/LoadingSpinner';

export default function SmartAutomationPage() {
  const { user } = useAuth();
  const { socket } = useSocket();
  const { showToast } = useToast();
  const [rooms, setRooms] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [events, setEvents] = useState([]);
  const [mqttInfo, setMqttInfo] = useState({
    mode: 'simulation',
    simulationActive: true,
    hardwareConnected: false,
    connected: false,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadRooms = useCallback(async () => {
    try {
      const res = await api.get('/classrooms');
      const list = res.data.data || [];
      setRooms(list);
      if (res.data.mqtt) setMqttInfo(res.data.mqtt);
      setSelectedId((prev) => prev || list[0]?._id || null);
    } catch (err) {
      showToast(getApiError(err, 'Failed to load smart classrooms'), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  const loadEvents = useCallback(async (roomId) => {
    if (!roomId) return;
    try {
      const res = await api.get(`/classrooms/${roomId}/events`);
      setEvents(res.data.data || []);
    } catch {
      // ignore non-fatal event fetch failure
    }
  }, []);

  useEffect(() => {
    loadRooms();
  }, [loadRooms]);

  useEffect(() => {
    if (selectedId) loadEvents(selectedId);
  }, [selectedId, loadEvents]);

  // Listen for real-time IoT device updates over authenticated Socket.io
  useEffect(() => {
    if (!socket) return undefined;
    const onUpdated = (payload) => {
      if (!payload?.classroom) return;
      setRooms((prev) =>
        prev.map((r) =>
          r._id === payload.classroom._id ? { ...r, ...payload.classroom } : r
        )
      );
      if (payload.classroom._id === selectedId) {
        loadEvents(selectedId);
      }
    };
    socket.on('classroom:deviceUpdated', onUpdated);
    return () => socket.off('classroom:deviceUpdated', onUpdated);
  }, [socket, selectedId, loadEvents]);

  const activeRoom = rooms.find((r) => r._id === selectedId) || rooms[0];

  const updateRoom = async (patchPayload, toastMsg) => {
    if (!activeRoom) return;
    setSaving(true);
    try {
      const res = await api.patch(`/classrooms/${activeRoom._id}/devices`, patchPayload);
      const updated = res.data.data;
      setRooms((prev) => prev.map((r) => (r._id === updated._id ? { ...r, ...updated } : r)));
      if (res.data.event) {
        setEvents((prev) => [res.data.event, ...prev].slice(0, 25));
      }
      if (toastMsg) showToast(toastMsg, 'success');
    } catch (err) {
      showToast(getApiError(err, 'Failed to update classroom device'), 'error');
      loadEvents(activeRoom._id);
    } finally {
      setSaving(false);
    }
  };

  const applyPreset = async (preset) => {
    if (!activeRoom) return;
    setSaving(true);
    try {
      const res = await api.post(`/classrooms/${activeRoom._id}/preset`, { preset });
      const updated = res.data.data;
      setRooms((prev) => prev.map((r) => (r._id === updated._id ? { ...r, ...updated } : r)));
      if (res.data.event) {
        setEvents((prev) => [res.data.event, ...prev].slice(0, 25));
      }
      showToast(`Applied ${preset} preset to ${activeRoom.roomCode}`, 'success');
    } catch (err) {
      showToast(getApiError(err, 'Preset update failed'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const toggleGatewayConnectivity = async () => {
    if (!activeRoom) return;
    setSaving(true);
    const nextOnline = !activeRoom.gatewayOnline;
    try {
      const res = await api.put(`/classrooms/${activeRoom._id}`, {
        gatewayOnline: nextOnline,
        status: nextOnline ? 'Online' : 'Offline',
      });
      const updated = res.data.data;
      setRooms((prev) => prev.map((r) => (r._id === updated._id ? { ...r, ...updated } : r)));
      showToast(
        `${activeRoom.roomCode} gateway marked ${nextOnline ? 'Online' : 'Offline'}`,
        nextOnline ? 'success' : 'warning'
      );
      loadEvents(activeRoom._id);
    } catch (err) {
      showToast(getApiError(err, 'Could not change gateway state'), 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingSpinner label="Connecting to Smart Classroom IoT Gateway..." />;
  if (!activeRoom) {
    return (
      <div className="card-surface p-gutter-lg text-center">
        <p className="font-body text-body-md text-on-surface-variant">No smart classrooms registered.</p>
      </div>
    );
  }

  const { devices } = activeRoom;
  const isOffline = !activeRoom.gatewayOnline || activeRoom.status === 'Offline';
  const canControl = activeRoom.canControl !== false;
  const controlsDisabled = saving || isOffline || !canControl;

  return (
    <>
      {/* Simulation vs Live Hardware Mode Notice */}
      <section
        aria-label="IoT Gateway Mode"
        className={`rounded-lg border p-gutter-md flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm ${
          mqttInfo.hardwareConnected
            ? 'bg-success-container/60 border-success/30 text-on-success-container'
            : 'bg-primary-container/60 border-primary/30 text-on-primary-container'
        }`}
      >
        <div className="flex items-start sm:items-center gap-gutter-sm">
          <span className="material-symbols-outlined text-[20px] shrink-0 mt-0.5 sm:mt-0">
            {mqttInfo.hardwareConnected ? 'router' : 'developer_board'}
          </span>
          <div className="font-body text-body-sm">
            {mqttInfo.hardwareConnected ? (
              <span>
                <strong>Live Hardware MQTT Broker Connected:</strong> Commands are published to{' '}
                <code className="font-mono">{mqttInfo.brokerUrl}</code>.
              </span>
            ) : (
              <span>
                <strong>Simulated Smart Gateway Mode:</strong> Operating with local software simulation
                (no physical IoT hardware is connected). Configure <code className="font-mono">MQTT_BROKER_URL</code>{' '}
                in <code className="font-mono">backend/.env</code> to bridge physical devices.
              </span>
            )}
          </div>
        </div>
        <Badge variant={mqttInfo.hardwareConnected ? 'success' : 'secondary'}>
          {mqttInfo.hardwareConnected ? 'Hardware Live' : 'Simulated Mode'}
        </Badge>
      </section>

      {/* Classroom Selection Bar */}
      <section className="card-surface p-gutter-md flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-md">
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <span className="font-label text-label-md text-on-surface-variant mr-gutter-xs">
            Active Classroom:
          </span>
          {rooms.map((room) => {
            const isSelected = room._id === activeRoom._id;
            return (
              <button
                key={room._id}
                type="button"
                onClick={() => setSelectedId(room._id)}
                className={`px-gutter-md py-gutter-sm rounded-md font-label text-label-md transition-colors duration-state-change cursor-pointer ${
                  isSelected
                    ? 'bg-secondary text-on-secondary'
                    : 'bg-surface-container-low text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {room.name}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <Badge variant={isOffline ? 'error' : activeRoom.status === 'Maintenance' ? 'warning' : 'success'}>
            <span
              className={`w-2 h-2 rounded-full ${
                isOffline ? 'bg-error' : activeRoom.status === 'Maintenance' ? 'bg-warning' : 'bg-success'
              }`}
            />
            {isOffline ? 'Gateway Offline' : `${activeRoom.status} · Synced`}
          </Badge>

          {user?.role === 'admin' && (
            <button
              type="button"
              disabled={saving}
              onClick={toggleGatewayConnectivity}
              className="px-gutter-md py-1 rounded-md border border-outline-variant hover:bg-surface-container-low font-label text-label-sm text-on-surface cursor-pointer"
            >
              {isOffline ? 'Restore Gateway' : 'Simulate Offline'}
            </button>
          )}
        </div>
      </section>

      {/* Authorization / Offline Alert Banners */}
      {!canControl && (
        <div className="rounded-md bg-warning-container border border-warning/30 p-gutter-md flex items-center gap-gutter-sm text-on-warning-container">
          <span className="material-symbols-outlined text-[20px]">lock</span>
          <p className="font-body text-body-sm">
            Read-only view: You are authorized to control devices only in classrooms assigned to your
            classes ({activeRoom.assignedGrade} is assigned elsewhere).
          </p>
        </div>
      )}

      {isOffline && (
        <div className="rounded-md bg-error-container border border-error/30 p-gutter-md flex items-center justify-between gap-gutter-sm text-on-error-container">
          <div className="flex items-center gap-gutter-sm">
            <span className="material-symbols-outlined text-[20px]">wifi_off</span>
            <p className="font-body text-body-sm">
              <strong>{activeRoom.roomCode} Gateway Offline:</strong> Device commands and energy presets are
              disabled until gateway connectivity is restored.
            </p>
          </div>
        </div>
      )}

      {/* Real-time Room Telemetry Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter-md items-stretch">
        <article className="card-surface p-gutter-lg flex items-center justify-between gap-gutter-md">
          <div>
            <span className="font-label text-label-md text-on-surface-variant block">Selected Room</span>
            <h2 className="font-headline text-title-lg text-on-surface mt-1">{activeRoom.name}</h2>
            <span className="font-body text-body-sm text-outline">
              {activeRoom.building} · {activeRoom.assignedGrade}
            </span>
          </div>
          <span className="w-10 h-10 rounded-md bg-secondary-container text-secondary flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">meeting_room</span>
          </span>
        </article>

        <article className="card-surface p-gutter-lg flex items-center justify-between gap-gutter-md">
          <div>
            <span className="font-label text-label-md text-on-surface-variant block">
              Room Temperature
            </span>
            <p className="font-headline text-headline-lg text-on-surface tabular-nums mt-1">
              {activeRoom.temperature}°C
            </p>
          </div>
          <div className="flex items-center gap-gutter-xs">
            <button
              type="button"
              disabled={controlsDisabled}
              onClick={() =>
                updateRoom(
                  { temperature: activeRoom.temperature - 1 },
                  `${activeRoom.roomCode} temperature set to ${activeRoom.temperature - 1}°C`
                )
              }
              aria-label="Decrease temperature"
              className="w-8 h-8 rounded-md border border-outline-variant hover:bg-surface-container-low font-label text-label-lg cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              -
            </button>
            <button
              type="button"
              disabled={controlsDisabled}
              onClick={() =>
                updateRoom(
                  { temperature: activeRoom.temperature + 1 },
                  `${activeRoom.roomCode} temperature set to ${activeRoom.temperature + 1}°C`
                )
              }
              aria-label="Increase temperature"
              className="w-8 h-8 rounded-md border border-outline-variant hover:bg-surface-container-low font-label text-label-lg cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              +
            </button>
          </div>
        </article>

        <article className="card-surface p-gutter-lg flex items-center justify-between gap-gutter-md">
          <div>
            <span className="font-label text-label-md text-on-surface-variant block">Live Occupancy</span>
            <p className="font-headline text-headline-lg text-on-surface tabular-nums mt-1">
              {activeRoom.currentOccupancy} / {activeRoom.capacity}
            </p>
          </div>
          <span className="w-10 h-10 rounded-md bg-primary-container text-primary flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">groups</span>
          </span>
        </article>

        <article className="card-surface p-gutter-lg flex flex-col justify-between gap-gutter-sm">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-md text-on-surface-variant">Energy Profile</span>
            <span className="font-label text-label-md text-success">{activeRoom.energyProfile}</span>
          </div>
          <div className="grid grid-cols-3 gap-gutter-xs">
            {['Eco Auto', 'Lecture', 'Standby'].map((preset) => (
              <button
                key={preset}
                type="button"
                disabled={controlsDisabled}
                onClick={() => applyPreset(preset)}
                className={`py-1 rounded-sm border font-label text-label-sm cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                  activeRoom.energyProfile === preset
                    ? 'border-primary bg-primary-container text-primary'
                    : 'border-outline-variant bg-surface-container-low text-on-surface-variant'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>
        </article>
      </section>

      {/* Interactive Device Controls Grid */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-gutter-md items-stretch">
        {/* Smart Lights */}
        <article className="card-surface p-gutter-lg flex flex-col justify-between gap-gutter-md">
          <header className="flex items-start justify-between gap-gutter-sm">
            <div className="flex items-center gap-gutter-sm">
              <span className="w-10 h-10 rounded-md bg-warning-container text-warning flex items-center justify-center">
                <span className="material-symbols-outlined text-[20px]">lightbulb</span>
              </span>
              <div>
                <h3 className="font-label text-label-lg text-on-surface">Smart Lights</h3>
                <span
                  className={`font-body text-body-sm tabular-nums ${
                    devices.lights.isOn ? 'text-success' : 'text-outline'
                  }`}
                >
                  {devices.lights.isOn ? `ON · ${devices.lights.brightness}% Brightness` : 'OFF · Standby'}
                </span>
              </div>
            </div>
            <button
              type="button"
              disabled={controlsDisabled}
              onClick={() =>
                updateRoom(
                  {
                    devices: {
                      lights: {
                        isOn: !devices.lights.isOn,
                        brightness: !devices.lights.isOn ? devices.lights.brightness || 75 : 0,
                      },
                    },
                  },
                  `Smart Lights turned ${!devices.lights.isOn ? 'ON' : 'OFF'}`
                )
              }
              className={`px-3 py-1 rounded-full font-label text-label-md cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                devices.lights.isOn
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-container text-on-surface-variant'
              }`}
            >
              {devices.lights.isOn ? 'ON' : 'OFF'}
            </button>
          </header>
          <div className="flex flex-col gap-gutter-xs">
            <label className="font-label text-label-md text-on-surface-variant">Dimmer Level</label>
            <input
              type="range"
              min="10"
              max="100"
              disabled={controlsDisabled}
              value={devices.lights.brightness || 0}
              onChange={(e) =>
                updateRoom({
                  devices: { lights: { isOn: true, brightness: Number(e.target.value) } },
                })
              }
              className="w-full accent-primary cursor-pointer disabled:opacity-40"
            />
          </div>
        </article>

        {/* Ceiling Fans */}
        <article className="card-surface p-gutter-lg flex flex-col justify-between gap-gutter-md">
          <header className="flex items-start justify-between gap-gutter-sm">
            <div className="flex items-center gap-gutter-sm">
              <span className="w-10 h-10 rounded-md bg-primary-container text-primary flex items-center justify-center">
                <span className="material-symbols-outlined text-[20px]">mode_fan</span>
              </span>
              <div>
                <h3 className="font-label text-label-lg text-on-surface">Ceiling Fans</h3>
                <span
                  className={`font-body text-body-sm ${
                    devices.fan.isOn ? 'text-success' : 'text-outline'
                  }`}
                >
                  {devices.fan.isOn ? `ON · Speed ${devices.fan.speed}` : 'OFF · Standby'}
                </span>
              </div>
            </div>
            <button
              type="button"
              disabled={controlsDisabled}
              onClick={() =>
                updateRoom(
                  { devices: { fan: { isOn: !devices.fan.isOn } } },
                  `Ceiling Fans turned ${!devices.fan.isOn ? 'ON' : 'OFF'}`
                )
              }
              className={`px-3 py-1 rounded-full font-label text-label-md cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                devices.fan.isOn
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-container text-on-surface-variant'
              }`}
            >
              {devices.fan.isOn ? 'ON' : 'OFF'}
            </button>
          </header>
          <div className="grid grid-cols-3 gap-gutter-xs">
            {['Low', 'Medium', 'High'].map((speed) => {
              const active = devices.fan.isOn && devices.fan.speed === speed;
              return (
                <button
                  key={speed}
                  type="button"
                  disabled={controlsDisabled}
                  onClick={() =>
                    updateRoom(
                      { devices: { fan: { isOn: true, speed } } },
                      `Fan speed set to ${speed}`
                    )
                  }
                  className={`py-1.5 rounded-sm border font-label text-label-md cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                    active
                      ? 'border-primary bg-primary-container text-primary'
                      : 'border-outline-variant bg-surface-container-low text-on-surface-variant'
                  }`}
                >
                  {speed === 'Medium' ? 'Med' : speed}
                </button>
              );
            })}
          </div>
        </article>

        {/* 4K Projector */}
        <article className="card-surface p-gutter-lg flex flex-col justify-between gap-gutter-md">
          <header className="flex items-start justify-between gap-gutter-sm">
            <div className="flex items-center gap-gutter-sm">
              <span className="w-10 h-10 rounded-md bg-secondary-container text-secondary flex items-center justify-center">
                <span className="material-symbols-outlined text-[20px]">videocam</span>
              </span>
              <div>
                <h3 className="font-label text-label-lg text-on-surface">4K Projector</h3>
                <span
                  className={`font-body text-body-sm ${
                    devices.projector.isOn ? 'text-success' : 'text-outline'
                  }`}
                >
                  {devices.projector.isOn
                    ? `ON · ${devices.projector.inputSource} Input`
                    : 'OFF · Standby'}
                </span>
              </div>
            </div>
            <button
              type="button"
              disabled={controlsDisabled}
              onClick={() =>
                updateRoom(
                  { devices: { projector: { isOn: !devices.projector.isOn } } },
                  `4K Projector turned ${!devices.projector.isOn ? 'ON' : 'OFF'}`
                )
              }
              className={`px-3 py-1 rounded-full font-label text-label-md cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                devices.projector.isOn
                  ? 'bg-secondary text-on-secondary'
                  : 'bg-surface-container text-on-surface-variant'
              }`}
            >
              {devices.projector.isOn ? 'ON' : 'OFF'}
            </button>
          </header>
          <div className="flex items-center justify-between pt-gutter-xs border-t border-outline-variant">
            <span className="font-body text-body-sm text-on-surface-variant">Lamp Life</span>
            <span className="font-mono text-mono-sm text-on-surface tabular-nums">
              {devices.projector.lampLife}% Remaining
            </span>
          </div>
        </article>

        {/* Smart Board Status */}
        <article className="card-surface p-gutter-lg flex flex-col justify-between gap-gutter-md">
          <header className="flex items-start justify-between gap-gutter-sm">
            <div className="flex items-center gap-gutter-sm">
              <span className="w-10 h-10 rounded-md bg-success-container text-success flex items-center justify-center">
                <span className="material-symbols-outlined text-[20px]">tv</span>
              </span>
              <div>
                <h3 className="font-label text-label-lg text-on-surface">Interactive Smart Board</h3>
                <span
                  className={`font-body text-body-sm ${
                    devices.smartBoard.isOnline ? 'text-success' : 'text-warning'
                  }`}
                >
                  {devices.smartBoard.isOnline ? 'Online · Touch Active' : 'Offline · Diagnostics'}
                </span>
              </div>
            </div>
            <button
              type="button"
              disabled={controlsDisabled}
              onClick={() =>
                updateRoom(
                  {
                    devices: {
                      smartBoard: {
                        isOnline: !devices.smartBoard.isOnline,
                        touchActive: !devices.smartBoard.isOnline,
                      },
                    },
                  },
                  `Smart Board ${!devices.smartBoard.isOnline ? 'synced online' : 'placed in standby'}`
                )
              }
              className="cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Badge variant={devices.smartBoard.isOnline ? 'success' : 'warning'}>
                {devices.smartBoard.isOnline ? 'Synced' : 'Offline'}
              </Badge>
            </button>
          </header>
          <div className="flex items-center justify-between pt-gutter-xs border-t border-outline-variant">
            <span className="font-body text-body-sm text-on-surface-variant">Firmware</span>
            <span className="font-mono text-mono-sm text-on-surface tabular-nums">
              {devices.smartBoard.firmware}
            </span>
          </div>
        </article>
      </section>

      {/* Centralized Table + Device Event History */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-lg items-stretch">
        <article className="xl:col-span-7 card-surface overflow-hidden">
          <header className="p-gutter-lg border-b border-outline-variant flex items-center justify-between gap-gutter-sm">
            <div>
              <h2 className="font-headline text-title-lg text-on-surface">
                Centralized Classroom Device Management
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Click any classroom row to inspect telemetry and issue commands
              </p>
            </div>
          </header>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-low border-b border-outline-variant">
                <tr>
                  <th className="px-gutter-lg py-gutter-sm font-label text-label-md text-on-surface-variant">
                    Classroom
                  </th>
                  <th className="px-gutter-lg py-gutter-sm font-label text-label-md text-on-surface-variant">
                    Lights & Fans
                  </th>
                  <th className="px-gutter-lg py-gutter-sm font-label text-label-md text-on-surface-variant">
                    Projector & Board
                  </th>
                  <th className="px-gutter-lg py-gutter-sm font-label text-label-md text-on-surface-variant">
                    Temp
                  </th>
                  <th className="px-gutter-lg py-gutter-sm font-label text-label-md text-on-surface-variant">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {rooms.map((room) => (
                  <tr
                    key={room._id}
                    onClick={() => setSelectedId(room._id)}
                    className={`cursor-pointer transition-colors ${
                      room._id === activeRoom._id
                        ? 'bg-secondary-container/30'
                        : 'hover:bg-surface-container-low/60'
                    }`}
                  >
                    <td className="px-gutter-lg py-gutter-md font-label text-label-lg text-on-surface">
                      {room.name}
                    </td>
                    <td className="px-gutter-lg py-gutter-md font-body text-body-md text-on-surface-variant tabular-nums">
                      {room.devices.lights.isOn ? `ON (${room.devices.lights.brightness}%)` : 'OFF'} ·{' '}
                      {room.devices.fan.isOn ? room.devices.fan.speed : 'OFF'}
                    </td>
                    <td className="px-gutter-lg py-gutter-md font-body text-body-md text-on-surface-variant">
                      {room.devices.projector.isOn ? 'Active' : 'Standby'} ·{' '}
                      {room.devices.smartBoard.isOnline ? 'Synced' : 'Offline'}
                    </td>
                    <td className="px-gutter-lg py-gutter-md font-mono text-mono-sm text-on-surface tabular-nums">
                      {room.temperature}°C
                    </td>
                    <td className="px-gutter-lg py-gutter-md">
                      <Badge
                        variant={
                          room.status === 'Online'
                            ? 'success'
                            : room.status === 'Maintenance'
                            ? 'warning'
                            : 'error'
                        }
                      >
                        {room.status}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>

        {/* Device Event History */}
        <article className="xl:col-span-5 card-surface p-gutter-lg flex flex-col gap-gutter-md">
          <header className="flex items-center justify-between">
            <div>
              <h2 className="font-headline text-title-lg text-on-surface">Device Event History</h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Recent commands & telemetry for {activeRoom.roomCode}
              </p>
            </div>
            <span className="font-mono text-mono-sm text-outline">
              {events.length} events
            </span>
          </header>

          {events.length === 0 ? (
            <p className="font-body text-body-sm text-on-surface-variant py-gutter-lg text-center">
              No device events recorded for {activeRoom.roomCode} yet.
            </p>
          ) : (
            <ul className="flex flex-col gap-gutter-sm max-h-80 overflow-y-auto pr-1">
              {events.map((ev) => (
                <li
                  key={ev._id}
                  className="p-gutter-sm rounded-md border border-outline-variant bg-surface-container-low/50 flex flex-col gap-1"
                >
                  <div className="flex items-center justify-between gap-gutter-xs">
                    <span className="font-label text-label-md text-on-surface">{ev.action}</span>
                    <Badge
                      variant={
                        ev.status === 'acknowledged'
                          ? 'success'
                          : ev.status === 'offline'
                          ? 'error'
                          : 'warning'
                      }
                    >
                      {ev.source === 'mqtt-broker' ? 'MQTT' : 'Sim'} · {ev.status}
                    </Badge>
                  </div>
                  <p className="font-body text-body-sm text-on-surface-variant">{ev.details}</p>
                  <span className="font-mono text-mono-sm text-outline tabular-nums">
                    {ev.actorName} · {new Date(ev.createdAt).toLocaleString()}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </article>
      </section>
    </>
  );
}
