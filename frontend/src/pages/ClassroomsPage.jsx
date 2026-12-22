import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Badge from '../components/ui/Badge';
import LoadingSpinner from '../components/ui/LoadingSpinner';
import Modal from '../components/ui/Modal';

export default function ClassroomsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [detailsRoom, setDetailsRoom] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    roomCode: '',
    name: '',
    building: 'Academic Block A',
    capacity: 40,
    assignedGrade: 'Grade 10-A',
    status: 'Online',
    smartEnabled: true,
  });

  const isAdmin = user?.role === 'admin';

  const loadRooms = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/classrooms');
      setRooms(res.data.data || []);
    } catch (err) {
      showToast(getApiError(err, 'Failed to load classrooms'), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadRooms();
  }, [loadRooms]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      roomCode: '',
      name: '',
      building: 'Academic Block A',
      capacity: 40,
      assignedGrade: 'Grade 10-A',
      status: 'Online',
      smartEnabled: true,
    });
    setModalOpen(true);
  };

  const openEdit = (room) => {
    setEditing(room);
    setForm({
      roomCode: room.roomCode,
      name: room.name,
      building: room.building,
      capacity: room.capacity,
      assignedGrade: room.assignedGrade,
      status: room.status,
      smartEnabled: room.smartEnabled,
    });
    setModalOpen(true);
  };

  const openDetails = async (room) => {
    try {
      const res = await api.get(`/classrooms/${room._id}`);
      setDetailsRoom(res.data.data);
    } catch (err) {
      showToast(getApiError(err, 'Could not fetch classroom details'), 'error');
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await api.put(`/classrooms/${editing._id}`, form);
        showToast(`Updated ${form.name}`, 'success');
      } else {
        await api.post('/classrooms', form);
        showToast(`Registered ${form.name}`, 'success');
      }
      setModalOpen(false);
      loadRooms();
    } catch (err) {
      showToast(getApiError(err, 'Could not save classroom'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (room) => {
    try {
      await api.delete(`/classrooms/${room._id}`);
      showToast(`Deleted ${room.roomCode}`, 'info');
      loadRooms();
    } catch (err) {
      showToast(getApiError(err, 'Delete failed'), 'error');
    }
  };

  if (loading) return <LoadingSpinner />;

  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        <p className="font-body text-body-md text-on-surface-variant">
          {rooms.length} campus classrooms · {rooms.filter((r) => r.smartEnabled).length} IoT smart-enabled
        </p>
        <div className="flex items-center gap-gutter-sm">
          <Link
            to="/automation"
            className="inline-flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-md bg-secondary text-on-secondary font-label text-label-md"
          >
            <span className="material-symbols-outlined text-[18px]">sensors</span>
            <span>Smart Automation Hub</span>
          </Link>
          {isAdmin && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-md bg-primary text-on-primary font-label text-label-md cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">add</span>
              <span>Add Classroom</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-gutter-md">
        {rooms.map((room) => (
          <article key={room._id} className="card-surface p-gutter-lg flex flex-col justify-between gap-gutter-md">
            <header className="flex items-start justify-between gap-gutter-sm">
              <div>
                <span className="font-mono text-mono-sm text-primary">{room.roomCode}</span>
                <h2 className="font-headline text-title-md text-on-surface mt-0.5">{room.name}</h2>
                <p className="font-body text-body-sm text-on-surface-variant">{room.building}</p>
              </div>
              <Badge
                variant={
                  room.status === 'Online' ? 'success' : room.status === 'Maintenance' ? 'warning' : 'error'
                }
              >
                {room.status}
              </Badge>
            </header>

            <div className="grid grid-cols-2 gap-gutter-sm p-gutter-md rounded-md bg-surface-container-low">
              <div>
                <span className="font-label text-label-sm text-on-surface-variant block">Occupancy</span>
                <span className="font-headline text-title-md text-on-surface tabular-nums">
                  {room.currentOccupancy} / {room.capacity}
                </span>
              </div>
              <div>
                <span className="font-label text-label-sm text-on-surface-variant block">Ambient Temp</span>
                <span className="font-headline text-title-md text-on-surface tabular-nums">
                  {room.temperature}°C
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between pt-gutter-xs border-t border-outline-variant gap-gutter-xs flex-wrap">
              <span className="font-body text-body-sm text-on-surface-variant">
                {room.assignedGrade}
              </span>
              <div className="flex items-center gap-gutter-xs">
                <button
                  type="button"
                  onClick={() => openDetails(room)}
                  className="px-2.5 py-1 rounded-sm border border-outline-variant hover:bg-surface-container-low font-label text-label-md cursor-pointer"
                >
                  Details
                </button>
                {isAdmin && (
                  <>
                    <button
                      type="button"
                      onClick={() => openEdit(room)}
                      className="px-2.5 py-1 rounded-sm border border-outline-variant hover:bg-surface-container-low font-label text-label-md cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(room)}
                      className="px-2.5 py-1 rounded-sm border border-error/30 text-error hover:bg-error-container/40 font-label text-label-md cursor-pointer"
                    >
                      Delete
                    </button>
                  </>
                )}
              </div>
            </div>
          </article>
        ))}
      </div>

      {/* Details Modal */}
      <Modal
        isOpen={Boolean(detailsRoom)}
        onClose={() => setDetailsRoom(null)}
        title={detailsRoom?.name || 'Classroom Details'}
        subtitle={`${detailsRoom?.building || ''} · ${detailsRoom?.assignedGrade || ''}`}
      >
        {detailsRoom && (
          <div className="flex flex-col gap-gutter-md">
            <div className="grid grid-cols-2 gap-gutter-sm font-body text-body-sm">
              <div className="p-gutter-sm rounded-md bg-surface-container-low">
                <strong>Lights:</strong>{' '}
                {detailsRoom.devices?.lights?.isOn
                  ? `ON (${detailsRoom.devices.lights.brightness}%)`
                  : 'OFF'}
              </div>
              <div className="p-gutter-sm rounded-md bg-surface-container-low">
                <strong>Fans:</strong>{' '}
                {detailsRoom.devices?.fan?.isOn ? `ON (${detailsRoom.devices.fan.speed})` : 'OFF'}
              </div>
              <div className="p-gutter-sm rounded-md bg-surface-container-low">
                <strong>Projector:</strong>{' '}
                {detailsRoom.devices?.projector?.isOn
                  ? `ON (${detailsRoom.devices.projector.lampLife}% lamp)`
                  : 'Standby'}
              </div>
              <div className="p-gutter-sm rounded-md bg-surface-container-low">
                <strong>Smart Board:</strong>{' '}
                {detailsRoom.devices?.smartBoard?.isOnline
                  ? `Online (${detailsRoom.devices.smartBoard.firmware})`
                  : 'Offline'}
              </div>
            </div>
            <div>
              <h3 className="font-label text-label-md text-on-surface mb-gutter-xs">
                Recent Device Events
              </h3>
              {(detailsRoom.events || []).length === 0 ? (
                <p className="font-body text-body-sm text-outline">No events logged yet.</p>
              ) : (
                <ul className="flex flex-col gap-1 max-h-48 overflow-y-auto">
                  {detailsRoom.events.slice(0, 6).map((ev) => (
                    <li key={ev._id} className="font-body text-body-sm text-on-surface-variant">
                      • <strong>{ev.action}</strong> — {ev.actorName} ({new Date(ev.createdAt).toLocaleString()})
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="flex justify-end">
              <Link
                to="/automation"
                className="px-gutter-md py-gutter-sm rounded-md bg-secondary text-on-secondary font-label text-label-md"
              >
                Open IoT Controls
              </Link>
            </div>
          </div>
        )}
      </Modal>

      {/* Create / Edit Classroom Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Classroom — ${editing.roomCode}` : 'Add Smart Classroom'}
      >
        <form onSubmit={handleSave} className="flex flex-col gap-gutter-md">
          <div className="grid grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Room Code</span>
              <input
                type="text"
                required
                value={form.roomCode}
                onChange={(e) => setForm({ ...form, roomCode: e.target.value })}
                placeholder="e.g. Room 308"
                className="rounded-md border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Capacity</span>
              <input
                type="number"
                min={1}
                required
                value={form.capacity}
                onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) })}
                className="rounded-md border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
              />
            </label>
          </div>
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md">Display Name</span>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Room 308 — Chemistry Smart Lab"
              className="rounded-md border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
            />
          </label>
          <div className="grid grid-cols-3 gap-gutter-sm">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Building</span>
              <input
                type="text"
                value={form.building}
                onChange={(e) => setForm({ ...form, building: e.target.value })}
                className="rounded-md border border-outline-variant px-gutter-sm py-gutter-sm font-body text-body-md"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Assigned Class</span>
              <input
                type="text"
                value={form.assignedGrade}
                onChange={(e) => setForm({ ...form, assignedGrade: e.target.value })}
                className="rounded-md border border-outline-variant px-gutter-sm py-gutter-sm font-body text-body-md"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Status</span>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="rounded-md border border-outline-variant px-gutter-sm py-gutter-sm font-body text-body-md"
              >
                <option value="Online">Online</option>
                <option value="Maintenance">Maintenance</option>
                <option value="Offline">Offline</option>
              </select>
            </label>
          </div>
          <div className="flex justify-end gap-gutter-sm">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-gutter-md py-gutter-sm rounded-md border border-outline-variant font-label text-label-md cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-gutter-lg py-gutter-sm rounded-md bg-primary text-on-primary font-label text-label-md cursor-pointer"
            >
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Classroom'}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
