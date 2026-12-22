const Teacher = require('../models/Teacher');
const TimetableSlot = require('../models/TimetableSlot');
const Classroom = require('../models/Classroom');

/**
 * Parse a class label like "Grade 10-A" into { grade: "Grade 10", section: "A" }.
 */
function parseClassLabel(label) {
  if (!label || typeof label !== 'string') return null;
  const match = label.trim().match(/^(Grade\s+\d+)-([A-Z0-9]+)$/i);
  if (!match) return null;
  return {
    grade: match[1].replace(/\s+/g, ' '),
    section: match[2].toUpperCase(),
  };
}

/**
 * Return the set of grade-section pairs and classroom IDs a teacher is authorized to manage.
 */
async function getTeacherScope(user) {
  const teacher = await Teacher.findOne({
    $or: [{ user: user._id }, { email: user.email }],
  }).lean();

  const classLabels = new Set(teacher?.assignedClasses || []);

  const slots = await TimetableSlot.find(
    teacher ? { $or: [{ teacher: teacher._id }, { teacherName: user.name }] } : { teacherName: user.name }
  )
    .select('grade section classroom roomName')
    .lean();

  const classroomIds = new Set();
  slots.forEach((slot) => {
    if (slot.grade && slot.section) {
      classLabels.add(`${slot.grade}-${slot.section.toUpperCase()}`);
    }
    if (slot.classroom) {
      classroomIds.add(slot.classroom.toString());
    }
  });

  const parsedClasses = Array.from(classLabels).map(parseClassLabel).filter(Boolean);

  if (classLabels.size > 0) {
    const assignedRooms = await Classroom.find({
      assignedGrade: { $in: Array.from(classLabels) },
    })
      .select('_id')
      .lean();
    assignedRooms.forEach((r) => classroomIds.add(r._id.toString()));
  }

  return {
    teacher,
    classLabels: Array.from(classLabels),
    parsedClasses,
    classroomIds: Array.from(classroomIds),
  };
}

function isClassInScope(scope, grade, section) {
  if (!scope || scope.parsedClasses.length === 0) return false;
  const sec = (section || '').toUpperCase();
  return scope.parsedClasses.some((c) => c.grade === grade && c.section === sec);
}

module.exports = {
  parseClassLabel,
  getTeacherScope,
  isClassInScope,
};
