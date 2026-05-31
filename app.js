const express = require('express');
const path = require('path');
const db = require('./db');

const app = express();
const port = process.env.PORT || 1000;

// Middleware for parsing JSON and urlencoded request bodies
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static files from the 'public' directory
app.use(express.static(path.join(__dirname, 'public')));

// ----------------------------------------------------
// API ROUTES
// ----------------------------------------------------

/**
 * 1. GET /api/dashboard
 * Fetch dashboard statistics for count cards and charts
 */
app.get('/api/dashboard', async (req, res) => {
  try {
    const studentCount = await db.get('SELECT COUNT(*) AS total FROM STUDENT');
    const tutorCount = await db.get('SELECT COUNT(*) AS total FROM TUTOR');
    const moduleCount = await db.get('SELECT COUNT(*) AS total FROM MODULES');
    const enrolmentCount = await db.get('SELECT COUNT(*) AS total FROM STUDENT_ENROLEMENT');
    
    // Top 5 courses by enrolment count
    const topEnrolled = await db.query(`
      SELECT m.MID, m.MNAME, COUNT(e.SID) AS enrolment_count 
      FROM MODULES m 
      LEFT JOIN STUDENT_ENROLEMENT e ON m.MID = e.MID 
      GROUP BY m.MID, m.MNAME 
      HAVING COUNT(e.SID) > 0
      ORDER BY enrolment_count DESC 
      LIMIT 5
    `);

    // Student counts by tutor
    const tutorDistribution = await db.query(`
      SELECT t.TName, COUNT(s.SID) AS student_count 
      FROM TUTOR t 
      JOIN STUDENT s ON t.Tut_Id = s.Tutor_Id 
      GROUP BY t.Tut_Id, t.TName 
      ORDER BY student_count DESC 
      LIMIT 5
    `);

    res.json({
      success: true,
      stats: {
        students: studentCount.total,
        tutors: tutorCount.total,
        modules: moduleCount.total,
        enrolments: enrolmentCount.total
      },
      topEnrolled,
      tutorDistribution
    });
  } catch (error) {
    console.error('Dashboard Stats Error:', error);
    res.status(500).json({ success: false, error: 'Internal Server Error' });
  }
});

/**
 * 2. GET /api/students
 * Fetch all students with preferences and tutor info
 */
app.get('/api/students', async (req, res) => {
  try {
    const students = await db.query(`
      SELECT s.SID, s.SNAME, s.EMAIL, s.Tutor_Id, t.TName AS Tutor_Name,
             lp.TPreference, lp.APreference
      FROM STUDENT s
      LEFT JOIN TUTOR t ON s.Tutor_Id = t.Tut_Id
      LEFT JOIN LEARN_PREFERENCE lp ON s.SID = lp.Stud_Id
      ORDER BY s.SID DESC
    `);
    res.json({ success: true, data: students });
  } catch (error) {
    console.error('Get Students Error:', error);
    res.status(500).json({ success: false, error: 'Internal Server Error' });
  }
});

/**
 * 3. POST /api/students
 * Create a new student and their learning preference
 */
app.post('/api/students', async (req, res) => {
  const { sid, sname, email, tutor_id, tpreference, apreference } = req.body;

  // Basic validation
  if (!sid || !sname || !email) {
    return res.status(400).json({ success: false, error: 'SID, Name, and Email are required fields.' });
  }

  try {
    // Check if SID already exists
    const existing = await db.get('SELECT SID FROM STUDENT WHERE SID = ?', [sid]);
    if (existing) {
      return res.status(400).json({ success: false, error: `Student with ID ${sid} already exists.` });
    }

    // Insert student record
    await db.run(
      'INSERT INTO STUDENT (SID, SNAME, EMAIL, Tutor_Id) VALUES (?, ?, ?, ?)',
      [sid, sname, email, tutor_id || null]
    );

    // Insert learning preference record
    if (tpreference || apreference) {
      await db.run(
        'INSERT INTO LEARN_PREFERENCE (TPreference, APreference, Stud_Id) VALUES (?, ?, ?)',
        [tpreference || null, apreference || null, sid]
      );
    }

    res.json({ success: true, message: 'Student registered successfully!' });
  } catch (error) {
    console.error('Create Student Error:', error);
    res.status(500).json({ success: false, error: 'Failed to create student.' });
  }
});

/**
 * 4. PUT /api/students/:id
 * Update an existing student and their learning preference
 */
app.put('/api/students/:id', async (req, res) => {
  const { id } = req.params;
  const { sname, email, tutor_id, tpreference, apreference } = req.body;

  if (!sname || !email) {
    return res.status(400).json({ success: false, error: 'Name and Email are required fields.' });
  }

  try {
    // Check if student exists
    const student = await db.get('SELECT SID FROM STUDENT WHERE SID = ?', [id]);
    if (!student) {
      return res.status(404).json({ success: false, error: 'Student not found.' });
    }

    // Update Student table
    await db.run(
      'UPDATE STUDENT SET SNAME = ?, EMAIL = ?, Tutor_Id = ? WHERE SID = ?',
      [sname, email, tutor_id || null, id]
    );

    // Update Learn Preference table
    const prefExists = await db.get('SELECT Stud_Id FROM LEARN_PREFERENCE WHERE Stud_Id = ?', [id]);
    if (prefExists) {
      await db.run(
        'UPDATE LEARN_PREFERENCE SET TPreference = ?, APreference = ? WHERE Stud_Id = ?',
        [tpreference || null, apreference || null, id]
      );
    } else if (tpreference || apreference) {
      await db.run(
        'INSERT INTO LEARN_PREFERENCE (TPreference, APreference, Stud_Id) VALUES (?, ?, ?)',
        [tpreference || null, apreference || null, id]
      );
    }

    res.json({ success: true, message: 'Student details updated successfully!' });
  } catch (error) {
    console.error('Update Student Error:', error);
    res.status(500).json({ success: false, error: 'Failed to update student.' });
  }
});

/**
 * 5. DELETE /api/students/:id
 * Delete student (foreign key cascade handles preferences and enrolments)
 */
app.delete('/api/students/:id', async (req, res) => {
  const { id } = req.params;

  try {
    // Check if student exists
    const student = await db.get('SELECT SID FROM STUDENT WHERE SID = ?', [id]);
    if (!student) {
      return res.status(404).json({ success: false, error: 'Student not found.' });
    }

    // Perform Delete
    await db.run('DELETE FROM STUDENT WHERE SID = ?', [id]);
    res.json({ success: true, message: 'Student and related records deleted successfully!' });
  } catch (error) {
    console.error('Delete Student Error:', error);
    res.status(500).json({ success: false, error: 'Failed to delete student.' });
  }
});

/**
 * 6. GET /api/tutors
 * Retrieve simple list of tutors for select dropdowns
 */
app.get('/api/tutors', async (req, res) => {
  try {
    const tutors = await db.query('SELECT Tut_Id, TName FROM TUTOR ORDER BY TName ASC');
    res.json({ success: true, data: tutors });
  } catch (error) {
    console.error('Get Tutors Error:', error);
    res.status(500).json({ success: false, error: 'Failed to retrieve tutors.' });
  }
});

/**
 * 7. GET /api/modules
 * Retrieve list of modules for dropdowns
 */
app.get('/api/modules', async (req, res) => {
  try {
    const modules = await db.query('SELECT MID, MNAME, LEVEL FROM MODULES ORDER BY MID ASC');
    res.json({ success: true, data: modules });
  } catch (error) {
    console.error('Get Modules Error:', error);
    res.status(500).json({ success: false, error: 'Failed to retrieve modules.' });
  }
});

/**
 * 8. GET /api/enrolments
 * Retrieve list of all student course registrations
 */
app.get('/api/enrolments', async (req, res) => {
  try {
    const enrolments = await db.query(`
      SELECT e.SID, s.SNAME, e.MID, m.MNAME, e.ACAD_YEAR
      FROM STUDENT_ENROLEMENT e
      JOIN STUDENT s ON e.SID = s.SID
      JOIN MODULES m ON e.MID = m.MID
      ORDER BY e.ACAD_YEAR DESC, s.SNAME ASC
    `);
    res.json({ success: true, data: enrolments });
  } catch (error) {
    console.error('Get Enrolments Error:', error);
    res.status(500).json({ success: false, error: 'Failed to retrieve enrolments.' });
  }
});

/**
 * 9. POST /api/enrolments
 * Enroll a student in a specific course
 */
app.post('/api/enrolments', async (req, res) => {
  const { sid, mid, acad_year } = req.body;

  if (!sid || !mid || !acad_year) {
    return res.status(400).json({ success: false, error: 'SID, MID, and Academic Year are required.' });
  }

  try {
    // Validate student existence
    const student = await db.get('SELECT SID FROM STUDENT WHERE SID = ?', [sid]);
    if (!student) {
      return res.status(400).json({ success: false, error: 'Selected student does not exist.' });
    }

    // Validate module existence
    const mod = await db.get('SELECT MID FROM MODULES WHERE MID = ?', [mid]);
    if (!mod) {
      return res.status(400).json({ success: false, error: 'Selected course module does not exist.' });
    }

    // Check if already enrolled in this module for this year
    const existing = await db.get(
      'SELECT SID FROM STUDENT_ENROLEMENT WHERE SID = ? AND MID = ? AND ACAD_YEAR = ?',
      [sid, mid, acad_year]
    );
    if (existing) {
      return res.status(400).json({ success: false, error: 'Student is already enrolled in this course for the selected academic year.' });
    }

    // Insert enrolment
    await db.run(
      'INSERT INTO STUDENT_ENROLEMENT (SID, MID, ACAD_YEAR) VALUES (?, ?, ?)',
      [sid, mid, acad_year]
    );

    res.json({ success: true, message: 'Student enrolled successfully!' });
  } catch (error) {
    console.error('Create Enrolment Error:', error);
    res.status(500).json({ success: false, error: 'Failed to enroll student.' });
  }
});

/**
 * 10. DELETE /api/enrolments
 * Drop a student from a course enrollment
 */
app.delete('/api/enrolments', async (req, res) => {
  const { sid, mid, acad_year } = req.query;

  if (!sid || !mid || !acad_year) {
    return res.status(400).json({ success: false, error: 'SID, MID, and Academic Year are required parameters.' });
  }

  try {
    const existing = await db.get(
      'SELECT SID FROM STUDENT_ENROLEMENT WHERE SID = ? AND MID = ? AND ACAD_YEAR = ?',
      [sid, mid, acad_year]
    );
    if (!existing) {
      return res.status(404).json({ success: false, error: 'Enrolment record not found.' });
    }

    await db.run(
      'DELETE FROM STUDENT_ENROLEMENT WHERE SID = ? AND MID = ? AND ACAD_YEAR = ?',
      [sid, mid, acad_year]
    );

    res.json({ success: true, message: 'Student dropped from course successfully.' });
  } catch (error) {
    console.error('Delete Enrolment Error:', error);
    res.status(500).json({ success: false, error: 'Failed to drop student from course.' });
  }
});

// Start Express Server
app.listen(port, () => {
  console.log(`Student Course Registration App running locally at http://localhost:${port}`);
});
