import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api, { downloadProtectedFile, getApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Badge from '../components/ui/Badge';
import EmptyState from '../components/ui/EmptyState';
import LoadingSpinner from '../components/ui/LoadingSpinner';
import Modal from '../components/ui/Modal';

export default function LearningPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [searchParams] = useSearchParams();
  const [materials, setMaterials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [grade, setGrade] = useState('All');
  const [type, setType] = useState('All');
  const [search, setSearch] = useState(
    searchParams.get('search') || searchParams.get('subjectCode') || ''
  );
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [file, setFile] = useState(null);
  const [form, setForm] = useState({
    title: '',
    subjectName: 'Physics',
    subjectCode: 'PHY-101',
    grade: 'Grade 10',
    type: 'PDF Notes',
    durationOrPages: '15 pages',
    resourceUrl: '',
    description: '',
  });

  const canManage = user?.role === 'admin' || user?.role === 'teacher';

  const loadMaterials = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/learning', {
        params: { grade, type, search: search || undefined },
      });
      setMaterials(res.data.data || []);
    } catch (err) {
      showToast(getApiError(err, 'Failed to load materials'), 'error');
    } finally {
      setLoading(false);
    }
  }, [grade, type, search, showToast]);

  useEffect(() => {
    loadMaterials();
  }, [loadMaterials]);

  const openCreate = () => {
    setEditing(null);
    setFile(null);
    setForm({
      title: '',
      subjectName: 'Physics',
      subjectCode: 'PHY-101',
      grade: 'Grade 10',
      type: 'PDF Notes',
      durationOrPages: '15 pages',
      resourceUrl: '',
      description: '',
    });
    setModalOpen(true);
  };

  const openEdit = (mat) => {
    setEditing(mat);
    setFile(null);
    setForm({
      title: mat.title,
      subjectName: mat.subjectName,
      subjectCode: mat.subjectCode,
      grade: mat.grade,
      type: mat.type,
      durationOrPages: mat.durationOrPages || '15 pages',
      resourceUrl: mat.resourceUrl || '',
      description: mat.description || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (editing) {
        await api.put(`/learning/${editing._id}`, form);
        showToast('Study material updated', 'success');
      } else {
        const fd = new FormData();
        Object.entries(form).forEach(([k, v]) => fd.append(k, v));
        if (file) fd.append('file', file);
        await api.post('/learning', fd);
        showToast('Study material published', 'success');
      }
      setModalOpen(false);
      loadMaterials();
    } catch (err) {
      showToast(getApiError(err, 'Could not save material'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleComplete = async (mat) => {
    try {
      const res = await api.patch(`/learning/${mat._id}/toggle-complete`);
      setMaterials((prev) =>
        prev.map((m) => (m._id === mat._id ? { ...m, completed: res.data.completed } : m))
      );
      showToast(res.data.completed ? 'Marked lesson completed' : 'Marked as in progress', 'info');
    } catch (err) {
      showToast(getApiError(err, 'Could not update progress'), 'error');
    }
  };

  const handleDownload = async (mat) => {
    try {
      await downloadProtectedFile(mat.filePath || mat.resourceUrl, mat.fileName || mat.title);
    } catch (err) {
      showToast(getApiError(err, 'Unable to download resource'), 'error');
    }
  };

  const handleDelete = async (mat) => {
    try {
      await api.delete(`/learning/${mat._id}`);
      showToast('Material removed', 'info');
      loadMaterials();
    } catch (err) {
      showToast(getApiError(err, 'Delete failed'), 'error');
    }
  };

  const completedCount = materials.filter((m) => m.completed).length;
  const progressPct =
    materials.length > 0 ? Math.round((completedCount / materials.length) * 100) : 0;

  return (
    <>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search notes, subjects, topics..."
            className="w-64 rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-sm"
          />
          <select
            value={grade}
            onChange={(e) => setGrade(e.target.value)}
            className="rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-sm"
          >
            <option value="All">All Grades</option>
            <option value="Grade 9">Grade 9</option>
            <option value="Grade 10">Grade 10</option>
            <option value="Grade 11">Grade 11</option>
            <option value="Grade 12">Grade 12</option>
          </select>
          <select
            value={type}
            onChange={(e) => setType(e.target.value)}
            className="rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-sm"
          >
            <option value="All">All Types</option>
            <option value="PDF Notes">PDF Notes</option>
            <option value="Video Lesson">Video Lesson</option>
            <option value="Lab Guide">Lab Guide</option>
            <option value="Worksheet">Worksheet</option>
            <option value="Slides">Slides</option>
          </select>
        </div>

        {canManage && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-md bg-primary text-on-primary font-label text-label-md cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">upload_file</span>
            <span>Upload Material</span>
          </button>
        )}
      </div>

      {/* Overall Learning Progress Bar */}
      {materials.length > 0 && (
        <section className="card-surface p-gutter-md flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
          <div>
            <span className="font-label text-label-md text-on-surface">
              Module Completion Progress
            </span>
            <p className="font-body text-body-sm text-on-surface-variant tabular-nums">
              {completedCount} of {materials.length} displayed modules completed ({progressPct}%)
            </p>
          </div>
          <div className="w-full sm:w-64 bg-surface-container-low rounded-full h-2.5 overflow-hidden">
            <div
              className="bg-primary h-2.5 rounded-full transition-all"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </section>
      )}

      {loading ? (
        <LoadingSpinner />
      ) : materials.length === 0 ? (
        <EmptyState
          icon="menu_book"
          title="No learning materials match your filter"
          description="Try selecting another grade or material type."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-gutter-md">
          {materials.map((m) => {
            const hasResource = Boolean(m.filePath || m.resourceUrl);
            const canEditThis =
              user?.role === 'admin' ||
              (user?.role === 'teacher' && (!m.uploadedBy || m.uploadedBy === user?._id));
            return (
              <article key={m._id} className="card-surface p-gutter-lg flex flex-col justify-between gap-gutter-md">
                <div className="flex flex-col gap-gutter-sm">
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <Badge variant={m.type === 'Video Lesson' ? 'secondary' : 'primary'}>
                      {m.subjectCode} · {m.type}
                    </Badge>
                    <span className="font-mono text-mono-sm text-outline">{m.grade}</span>
                  </div>
                  <h2 className="font-headline text-title-md text-on-surface">{m.title}</h2>
                  <p className="font-body text-body-sm text-on-surface-variant">{m.description}</p>
                </div>

                <div className="flex flex-col gap-gutter-sm pt-gutter-sm border-t border-outline-variant">
                  <div className="flex items-center justify-between font-body text-body-sm text-on-surface-variant">
                    <span>By {m.uploaderName}</span>
                    <span className="tabular-nums">{m.durationOrPages}</span>
                  </div>

                  <div className="flex items-center justify-between gap-gutter-xs flex-wrap">
                    <div className="flex items-center gap-gutter-xs">
                      {hasResource ? (
                        <button
                          type="button"
                          onClick={() => handleDownload(m)}
                          className="inline-flex items-center gap-1 px-gutter-md py-1.5 rounded-md bg-primary text-on-primary font-label text-label-md cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[16px]">
                            {m.filePath ? 'download' : 'open_in_new'}
                          </span>
                          <span>{m.filePath ? 'Download' : 'Open'}</span>
                        </button>
                      ) : (
                        <span className="font-label text-label-sm text-outline">Notes Included</span>
                      )}

                      <button
                        type="button"
                        onClick={() => handleToggleComplete(m)}
                        className={`inline-flex items-center gap-1 px-gutter-md py-1.5 rounded-md border font-label text-label-md cursor-pointer ${
                          m.completed
                            ? 'border-success/30 bg-success-container text-on-success-container'
                            : 'border-outline-variant hover:bg-surface-container-low text-on-surface'
                        }`}
                      >
                        <span className="material-symbols-outlined text-[16px]">
                          {m.completed ? 'check_circle' : 'radio_button_unchecked'}
                        </span>
                        <span>{m.completed ? 'Completed' : 'Mark Done'}</span>
                      </button>
                    </div>

                    {canEditThis && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(m)}
                          aria-label="Edit material"
                          className="p-1.5 rounded-md text-on-surface-variant hover:bg-surface-container-low cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[18px]">edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(m)}
                          aria-label="Delete material"
                          className="p-1.5 rounded-md text-error hover:bg-error-container/40 cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[18px]">delete</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Study Material' : 'Upload Study Material'}
      >
        <form onSubmit={handleSave} className="flex flex-col gap-gutter-md">
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md">Title</span>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="rounded-md border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
            />
          </label>
          <div className="grid grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Subject Name</span>
              <input
                type="text"
                required
                value={form.subjectName}
                onChange={(e) => setForm({ ...form, subjectName: e.target.value })}
                className="rounded-md border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Subject Code</span>
              <input
                type="text"
                required
                value={form.subjectCode}
                onChange={(e) => setForm({ ...form, subjectCode: e.target.value })}
                className="rounded-md border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
              />
            </label>
          </div>
          <div className="grid grid-cols-3 gap-gutter-sm">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Grade</span>
              <select
                value={form.grade}
                onChange={(e) => setForm({ ...form, grade: e.target.value })}
                className="rounded-md border border-outline-variant px-gutter-sm py-gutter-sm font-body text-body-md"
              >
                <option value="Grade 9">Grade 9</option>
                <option value="Grade 10">Grade 10</option>
                <option value="Grade 11">Grade 11</option>
                <option value="Grade 12">Grade 12</option>
              </select>
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Type</span>
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
                className="rounded-md border border-outline-variant px-gutter-sm py-gutter-sm font-body text-body-md"
              >
                <option value="PDF Notes">PDF Notes</option>
                <option value="Video Lesson">Video Lesson</option>
                <option value="Lab Guide">Lab Guide</option>
                <option value="Worksheet">Worksheet</option>
                <option value="Slides">Slides</option>
              </select>
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Length</span>
              <input
                type="text"
                value={form.durationOrPages}
                onChange={(e) => setForm({ ...form, durationOrPages: e.target.value })}
                className="rounded-md border border-outline-variant px-gutter-sm py-gutter-sm font-body text-body-md"
              />
            </label>
          </div>
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md">Resource URL (optional)</span>
            <input
              type="url"
              value={form.resourceUrl}
              onChange={(e) => setForm({ ...form, resourceUrl: e.target.value })}
              placeholder="https://..."
              className="rounded-md border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
            />
          </label>
          {!editing && (
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Attach File (optional, max 10MB)</span>
              <input type="file" onChange={(e) => setFile(e.target.files?.[0] || null)} />
            </label>
          )}
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md">Description</span>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="rounded-md border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
            />
          </label>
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
              disabled={submitting}
              className="px-gutter-lg py-gutter-sm rounded-md bg-primary text-on-primary font-label text-label-md cursor-pointer"
            >
              {submitting ? 'Saving...' : editing ? 'Save Changes' : 'Publish Material'}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
