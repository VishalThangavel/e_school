const assert = require('assert');
const path = require('path');

require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

process.env.USE_IN_MEMORY_DB = process.env.USE_IN_MEMORY_DB || 'true';
process.env.AUTO_SEED = 'true';
process.env.NODE_ENV = 'test';

const { connectDB, disconnectDB } = require('../config/db');
const { seedIfEmpty } = require('../services/seedService');
const { initSocket } = require('../services/socketService');
const { initMqtt } = require('../services/mqttService');
const { server } = require('../server');

const TEST_PORT = 5056;
const BASE = `http://127.0.0.1:${TEST_PORT}/api`;

async function apiReq(endpoint, options = {}) {
  const res = await fetch(`${BASE}${endpoint}`, {
    ...options,
    headers: {
      ...(options.body && !(options.body instanceof FormData)
        ? { 'Content-Type': 'application/json' }
        : {}),
      ...(options.headers || {}),
    },
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = text;
  }
  return { status: res.status, data: json };
}

async function runTests() {
  try {
    await connectDB();
    await seedIfEmpty();
    initSocket(server, '*');
    initMqtt();

    await new Promise((resolve) => server.listen(TEST_PORT, resolve));

    // 1. Health & Unauthenticated Protection
    const health = await apiReq('/health');
    assert.strictEqual(health.status, 200);
    assert.strictEqual(health.data.success, true);

    const unauth = await apiReq('/students');
    assert.strictEqual(unauth.status, 401);

    const notFound = await apiReq('/does-not-exist');
    assert.strictEqual(notFound.status, 404);

    // 2. Security: Block public admin registration
    const adminRegAttempt = await apiReq('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Rogue Admin',
        email: 'rogue@eschool360.edu',
        password: 'Password@123',
        role: 'admin',
      }),
    });
    assert.ok(adminRegAttempt.status === 400 || adminRegAttempt.status === 403);

    // 3. Student registration & /auth/me
    const studentReg = await apiReq('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Test Registered Student',
        email: 'reg.student@eschool360.edu',
        password: 'Password@123',
        role: 'student',
        grade: 'Grade 10',
        section: 'A',
      }),
    });
    assert.strictEqual(studentReg.status, 201);
    assert.strictEqual(studentReg.data.user.role, 'student');

    const meRes = await apiReq('/auth/me', {
      headers: { Authorization: `Bearer ${studentReg.data.token}` },
    });
    assert.strictEqual(meRes.status, 200);
    assert.strictEqual(meRes.data.user.email, 'reg.student@eschool360.edu');

    // 4. Login for Admin, Teacher, Student + role mismatch
    const adminLogin = await apiReq('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'principal.verma@eschool360.edu',
        password: 'Password@123',
        role: 'admin',
      }),
    });
    assert.strictEqual(adminLogin.status, 200);
    const adminToken = adminLogin.data.token;

    const teacherLogin = await apiReq('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'priya.nair@eschool360.edu',
        password: 'Password@123',
        role: 'teacher',
      }),
    });
    assert.strictEqual(teacherLogin.status, 200);
    const teacherToken = teacherLogin.data.token;

    const studentLogin = await apiReq('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'aarav.sharma@eschool360.edu',
        password: 'Password@123',
        role: 'student',
      }),
    });
    assert.strictEqual(studentLogin.status, 200);
    const studentToken = studentLogin.data.token;

    const badRole = await apiReq('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'aarav.sharma@eschool360.edu',
        password: 'Password@123',
        role: 'admin',
      }),
    });
    assert.strictEqual(badRole.status, 403);

    // 5. RBAC & IDOR checks
    const forbiddenDash = await apiReq('/dashboard/admin', {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.strictEqual(forbiddenDash.status, 403);

    const allStudentsAdmin = await apiReq('/students?page=1&limit=5', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.strictEqual(allStudentsAdmin.status, 200);
    assert.ok(allStudentsAdmin.data.pagination.total >= 8);
    assert.ok(allStudentsAdmin.data.data.length <= 5);

    const ananya = allStudentsAdmin.data.data.find((s) => s.email === 'ananya.patel@eschool360.edu');
    if (ananya) {
      const idorAttempt = await apiReq(`/students/${ananya._id}`, {
        headers: { Authorization: `Bearer ${studentToken}` },
      });
      assert.strictEqual(idorAttempt.status, 403);
    }

    const invalidIdErr = await apiReq('/students/not-a-valid-object-id', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.strictEqual(invalidIdErr.status, 400);

    // 6. Student CRUD
    const createSt = await apiReq('/students', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        name: 'CRUD Student',
        email: 'crud.student@eschool360.edu',
        grade: 'Grade 9',
        section: 'B',
      }),
    });
    assert.strictEqual(createSt.status, 201);
    const stId = createSt.data.data._id;

    const dupSt = await apiReq('/students', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        name: 'CRUD Student',
        email: 'crud.student@eschool360.edu',
        grade: 'Grade 9',
        section: 'B',
      }),
    });
    assert.strictEqual(dupSt.status, 409);

    const updateSt = await apiReq(`/students/${stId}`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ status: 'On Track' }),
    });
    assert.strictEqual(updateSt.status, 200);
    assert.strictEqual(updateSt.data.data.status, 'On Track');

    const deleteSt = await apiReq(`/students/${stId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.strictEqual(deleteSt.status, 200);

    // 7. Teacher Directory Privacy & CRUD
    const teachersForStudent = await apiReq('/teachers', {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.strictEqual(teachersForStudent.status, 200);
    assert.strictEqual(teachersForStudent.data.data[0].phone, undefined);

    const newTeacher = await apiReq('/teachers', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        name: 'Dr. Kavya Sen',
        email: 'kavya.sen@eschool360.edu',
        department: 'Chemistry',
      }),
    });
    assert.strictEqual(newTeacher.status, 201);
    const delTeacher = await apiReq(`/teachers/${newTeacher.data.data._id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.strictEqual(delTeacher.status, 200);

    // 8. Smart Classroom IoT, Simulation Status, Device Event History & Offline Rejection
    const roomsRes = await apiReq('/classrooms', {
      headers: { Authorization: `Bearer ${teacherToken}` },
    });
    assert.strictEqual(roomsRes.status, 200);
    assert.strictEqual(roomsRes.data.mqtt.mode, 'simulation');
    assert.strictEqual(roomsRes.data.mqtt.hardwareConnected, false);

    const room304 = roomsRes.data.data.find((r) => r.roomCode === 'Room 304');
    const room402 = roomsRes.data.data.find((r) => r.roomCode === 'Room 402');

    // Authorized teacher controls Room 304
    const devRes = await apiReq(`/classrooms/${room304._id}/devices`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${teacherToken}` },
      body: JSON.stringify({
        temperature: 21,
        devices: { lights: { isOn: true, brightness: 80 }, fan: { isOn: true, speed: 'High' } },
      }),
    });
    assert.strictEqual(devRes.status, 200);
    assert.strictEqual(devRes.data.data.temperature, 21);

    // Device event history recorded
    const eventsRes = await apiReq(`/classrooms/${room304._id}/events`, {
      headers: { Authorization: `Bearer ${teacherToken}` },
    });
    assert.strictEqual(eventsRes.status, 200);
    assert.ok(eventsRes.data.data.length >= 1);

    // Offline classroom (Room 402) rejects commands with 409
    const offlineCmd = await apiReq(`/classrooms/${room402._id}/devices`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ temperature: 20 }),
    });
    assert.strictEqual(offlineCmd.status, 409);

    // Student cannot control classroom devices
    const studentIoT = await apiReq(`/classrooms/${room304._id}/devices`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${studentToken}` },
      body: JSON.stringify({ temperature: 20 }),
    });
    assert.strictEqual(studentIoT.status, 403);

    // 9. Learning Material + Completion + File Protection
    const formData = new FormData();
    formData.append('title', 'Uploaded Physics Handout');
    formData.append('subjectCode', 'PHY-101');
    formData.append('subjectName', 'Physics');
    formData.append('grade', 'Grade 10');
    formData.append('type', 'PDF Notes');
    formData.append('file', new Blob(['%PDF-1.4 test content'], { type: 'application/pdf' }), 'handout.pdf');

    const matUpload = await apiReq('/learning', {
      method: 'POST',
      headers: { Authorization: `Bearer ${teacherToken}` },
      body: formData,
    });
    assert.strictEqual(matUpload.status, 201);
    assert.ok(matUpload.data.data.filePath.startsWith('/api/files/'));

    // Unauthenticated file access blocked
    const filename = matUpload.data.data.filePath.split('/').pop();
    const unauthFile = await apiReq(`/files/${filename}`);
    assert.strictEqual(unauthFile.status, 401);

    // Authenticated file access succeeds
    const authFile = await apiReq(`/files/${filename}`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.strictEqual(authFile.status, 200);

    const toggleMat = await apiReq(`/learning/${matUpload.data.data._id}/toggle-complete`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.strictEqual(toggleMat.status, 200);
    assert.strictEqual(toggleMat.data.completed, true);

    // 10. Assignment Create -> Edit -> Submit -> Grade
    const newAssign = await apiReq('/assignments', {
      method: 'POST',
      headers: { Authorization: `Bearer ${teacherToken}` },
      body: JSON.stringify({
        title: 'E2E Verification Assignment',
        description: 'Test assignment workflow',
        subjectCode: 'PHY-101',
        subjectName: 'Physics',
        grade: 'Grade 10',
        section: 'A',
        dueDate: '2026-12-28',
        maxMarks: 100,
      }),
    });
    assert.strictEqual(newAssign.status, 201);
    const assignId = newAssign.data.data._id;

    const editAssign = await apiReq(`/assignments/${assignId}`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${teacherToken}` },
      body: JSON.stringify({ title: 'Updated E2E Assignment' }),
    });
    assert.strictEqual(editAssign.status, 200);
    assert.strictEqual(editAssign.data.data.title, 'Updated E2E Assignment');

    const submitRes = await apiReq(`/assignments/${assignId}/submit`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${studentToken}` },
      body: JSON.stringify({ content: 'Submitted complete derivations and charts.' }),
    });
    assert.strictEqual(submitRes.status, 201);

    const badGrade = await apiReq(`/assignments/submissions/${submitRes.data.data._id}/grade`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${teacherToken}` },
      body: JSON.stringify({ marks: 150 }),
    });
    assert.strictEqual(badGrade.status, 400);

    const gradeRes = await apiReq(`/assignments/submissions/${submitRes.data.data._id}/grade`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${teacherToken}` },
      body: JSON.stringify({ marks: 96, feedback: 'Well documented!' }),
    });
    assert.strictEqual(gradeRes.status, 200);
    assert.strictEqual(gradeRes.data.data.marks, 96);

    // 11. Attendance Marking & Summary Reports
    const g10Students = await apiReq('/students?grade=Grade%2010&section=A', {
      headers: { Authorization: `Bearer ${teacherToken}` },
    });
    const attRecords = g10Students.data.data.map((s) => ({
      student: s._id,
      studentId: s.studentId,
      studentName: s.name,
      status: 'Present',
    }));
    const attRes = await apiReq('/attendance', {
      method: 'POST',
      headers: { Authorization: `Bearer ${teacherToken}` },
      body: JSON.stringify({
        date: '2026-12-22',
        grade: 'Grade 10',
        section: 'A',
        subject: 'Physics',
        records: attRecords,
      }),
    });
    assert.strictEqual(attRes.status, 201);

    const attSummary = await apiReq('/attendance/summary', {
      headers: { Authorization: `Bearer ${teacherToken}` },
    });
    assert.strictEqual(attSummary.status, 200);
    assert.ok(attSummary.data.data.classroomReports.length >= 1);

    // 12. Notifications & Analytics with Filters + CSV Export
    const notifPost = await apiReq('/notifications', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        title: 'E2E Test Alert',
        message: 'Testing broadcast',
      }),
    });
    assert.strictEqual(notifPost.status, 201);

    const analyticsRes = await apiReq('/analytics?grade=Grade%2010&startDate=2026-01-01', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.strictEqual(analyticsRes.status, 200);
    assert.ok(analyticsRes.data.data.assignmentStats);
    assert.ok(Array.isArray(analyticsRes.data.data.classroomStats));
    assert.ok(Array.isArray(analyticsRes.data.data.teacherActivity));

    const exportRes = await apiReq('/analytics/export', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.strictEqual(exportRes.status, 200);
    assert.ok(String(exportRes.data).includes('Student ID,Name,Email'));

    // 13. Dashboards for all 3 roles
    const [dAdmin, dTeacher, dStudent] = await Promise.all([
      apiReq('/dashboard/admin', { headers: { Authorization: `Bearer ${adminToken}` } }),
      apiReq('/dashboard/teacher', { headers: { Authorization: `Bearer ${teacherToken}` } }),
      apiReq('/dashboard/student', { headers: { Authorization: `Bearer ${studentToken}` } }),
    ]);
    assert.strictEqual(dAdmin.status, 200);
    assert.strictEqual(dTeacher.status, 200);
    assert.strictEqual(dStudent.status, 200);
    assert.ok(dStudent.data.data.student.studentId);

    console.log('ALL API & SECURITY INTEGRATION CHECKS PASSED.');
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await disconnectDB();
  }
}

runTests().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
