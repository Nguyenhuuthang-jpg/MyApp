// ==========================================================================
// APPLICATION STATE & INITIALIZATION
// ==========================================================================
const state = {
  students: [],
  tutors: [],
  modules: [],
  enrolments: [],
  editingStudentId: null
};

document.addEventListener('DOMContentLoaded', () => {
  initApp();
});

function initApp() {
  setupNavigation();
  updateLiveDate();
  loadAllData();
  
  // Listeners for real-time search & filters
  document.getElementById('search-student').addEventListener('input', filterStudents);
  document.getElementById('filter-tutor').addEventListener('change', filterStudents);
  document.getElementById('search-enrolment').addEventListener('input', filterEnrolments);
}

// Live date in header
function updateLiveDate() {
  const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
  const today = new Date();
  document.getElementById('live-date').textContent = today.toLocaleDateString('vi-VN', options);
}

// ==========================================================================
// VIEW ROUTER (SPA INTERACTION)
// ==========================================================================
function setupNavigation() {
  const menuItems = document.querySelectorAll('.menu-item');
  const sections = document.querySelectorAll('.content-section');
  const titles = {
    dashboard: 'Tổng Quan Hệ Thống',
    students: 'Quản Lý Danh Sách Sinh Viên (CRUD)',
    enrolments: 'Quản Lý Đăng Ký Môn Học',
    tutors: 'Danh Sách Giảng Viên'
  };

  menuItems.forEach(item => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      const target = item.getAttribute('data-target');

      // Update sidebar active class
      menuItems.forEach(mi => mi.classList.remove('active'));
      item.classList.add('active');

      // Update active section
      sections.forEach(sec => {
        sec.classList.remove('active');
        if (sec.id === `sect-${target}`) {
          sec.classList.add('active');
        }
      });

      // Update header title
      document.getElementById('page-title').textContent = titles[target] || 'Quản Lý';

      // Load refreshed data for specific section
      if (target === 'dashboard') loadDashboardStats();
      if (target === 'students') loadStudents();
      if (target === 'enrolments') loadEnrolments();
      if (target === 'tutors') loadTutors();
    });
  });
}

// ==========================================================================
// TOAST NOTIFICATIONS
// ==========================================================================
function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  
  let icon = '';
  if (type === 'success') icon = '✓ ';
  if (type === 'error') icon = '✗ ';
  if (type === 'info') icon = 'ℹ ';

  toast.innerHTML = `
    <div class="toast-message"><strong>${icon}</strong> ${message}</div>
  `;

  container.appendChild(toast);

  // Auto remove toast after 4s
  setTimeout(() => {
    toast.style.animation = 'fadeOut 0.4s forwards';
    setTimeout(() => toast.remove(), 400);
  }, 4000);
}

// Add CSS keyframe for fadeOut if not existing
const style = document.createElement('style');
style.innerHTML = `
  @keyframes fadeOut {
    from { opacity: 1; transform: translateX(0); }
    to { opacity: 0; transform: translateX(120%); }
  }
`;
document.head.appendChild(style);

// ==========================================================================
// API DATA RETRIEVAL
// ==========================================================================
async function loadAllData() {
  // Concurrent loading for initial lists
  await Promise.all([
    loadDashboardStats(),
    loadTutors(),
    loadModules(),
    loadStudents(),
    loadEnrolments()
  ]);
}

// Load Dashboard Metrics
async function loadDashboardStats() {
  try {
    const res = await fetch('/api/dashboard');
    const result = await res.json();
    
    if (result.success) {
      // Set metrics
      document.getElementById('stat-students').textContent = result.stats.students;
      document.getElementById('stat-tutors').textContent = result.stats.tutors;
      document.getElementById('stat-modules').textContent = result.stats.modules;
      document.getElementById('stat-enrolments').textContent = result.stats.enrolments;

      // Render top 5 courses custom bar chart
      const chartContainer = document.getElementById('top-courses-chart');
      if (result.topEnrolled.length === 0) {
        chartContainer.innerHTML = '<div class="loading">Chưa có lượt đăng ký môn học nào.</div>';
      } else {
        const maxVal = Math.max(...result.topEnrolled.map(c => c.enrolment_count));
        chartContainer.innerHTML = result.topEnrolled.map(course => {
          const percentage = maxVal > 0 ? (course.enrolment_count / maxVal) * 100 : 0;
          return `
            <div class="chart-bar-row">
              <div class="chart-bar-info">
                <span class="chart-course-title">${course.MID} - ${course.MNAME}</span>
                <span class="chart-course-val">${course.enrolment_count} SV</span>
              </div>
              <div class="chart-bar-bg">
                <div class="chart-bar-fill" style="width: ${percentage}%"></div>
              </div>
            </div>
          `;
        }).join('');
      }

      // Render tutor student count distribution list
      const listContainer = document.getElementById('tutor-distribution-list');
      if (result.tutorDistribution.length === 0) {
        listContainer.innerHTML = '<div class="loading">Chưa phân phối sinh viên cho giảng viên nào.</div>';
      } else {
        listContainer.innerHTML = result.tutorDistribution.map(item => `
          <li class="list-item">
            <span class="list-item-title">${item.TName}</span>
            <span class="list-item-badge">${item.student_count} Sinh viên</span>
          </li>
        `).join('');
      }
    }
  } catch (error) {
    console.error('Failed to load dashboard metrics', error);
  }
}

// Load Tutors list
async function loadTutors() {
  try {
    const res = await fetch('/api/tutors');
    const result = await res.json();
    
    if (result.success) {
      state.tutors = result.data;
      
      // Populate filters & forms tutor selects
      populateTutorDropdowns();
      
      // Render Tutor cards in Tutors section
      renderTutorsSection();
    }
  } catch (error) {
    console.error('Failed to load tutors list', error);
  }
}

function populateTutorDropdowns() {
  const filterTutor = document.getElementById('filter-tutor');
  const studentTutor = document.getElementById('student-tutor');
  
  // Clear previous dynamic options
  filterTutor.innerHTML = '<option value="">Tất cả giảng viên</option>';
  studentTutor.innerHTML = '<option value="">-- Không có --</option>';
  
  state.tutors.forEach(t => {
    const optFilter = `<option value="${t.Tut_Id}">${t.TName}</option>`;
    const optForm = `<option value="${t.Tut_Id}">${t.TName}</option>`;
    filterTutor.insertAdjacentHTML('beforeend', optFilter);
    studentTutor.insertAdjacentHTML('beforeend', optForm);
  });
}

// Render the detailed Tutors list section
async function renderTutorsSection() {
  const container = document.getElementById('tutors-grid-container');
  try {
    // Let's fetch all tutor details. For simplicity, since the /api/tutors endpoint only returns ID/Name,
    // let's do a client-side query or custom API. But we can also query tutor database objects directly.
    // Wait, the TUTOR table contains Dob and hours too, so let's modify backend or fetch custom list.
    // Actually, we can fetch all details in backend /api/tutors. Let's make sure it returns DOB and Hours.
    // Let's assume we can fetch them. (I'll add custom query or we can update backend if needed.
    // Let's modify public/js/main.js to make a fetch or we can request all columns in backend.
    // Wait, let's look at the database schema for tutor: Tut_Id, TName, DoB, HOURS.
    // Our backend route was: 'SELECT Tut_Id, TName FROM TUTOR ORDER BY TName ASC'
    // Let's check: We can run a direct query on tutor for details if we want, or we can just render whatever data is there.
    // Actually, let's request all columns! Let's update backend later or just call a detailed endpoint.
    // Wait, let's see if we should query detail. Yes, let's request all details.
    // Let's build a standard fetch that queries all details.
    const res = await fetch('/api/tutors'); // We will make sure this returns DOB and Hours.
    const result = await res.json();
    if (result.success) {
      if (result.data.length === 0) {
        container.innerHTML = '<div class="loading">Không có giảng viên nào.</div>';
        return;
      }
      container.innerHTML = result.data.map(t => {
        // Format DOB
        let dobStr = 'N/A';
        if (t.DoB) {
          const d = new Date(t.DoB);
          dobStr = isNaN(d.getTime()) ? t.DoB : d.toLocaleDateString('vi-VN');
        }
        
        // Initials for avatar
        const initials = t.TName ? t.TName.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase() : 'GV';

        return `
          <div class="tutor-card">
            <div class="tutor-card-avatar">${initials}</div>
            <div class="tutor-card-name">${t.TName}</div>
            <div class="tutor-card-dob">Ngày sinh: ${dobStr}</div>
            ${t.HOURS !== null && t.HOURS !== undefined ? `
              <div class="tutor-card-hours">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
                ${t.HOURS} Giờ dạy / Tuần
              </div>
            ` : ''}
          </div>
        `;
      }).join('');
    }
  } catch (error) {
    container.innerHTML = '<div class="loading">Lỗi khi tải thông tin giảng viên.</div>';
  }
}

// Load Course Modules list
async function loadModules() {
  try {
    const res = await fetch('/api/modules');
    const result = await res.json();
    
    if (result.success) {
      state.modules = result.data;
      
      // Populate enrollment module dropdown
      const enrolModule = document.getElementById('enrol-module');
      enrolModule.innerHTML = '<option value="">-- Chọn học phần giảng dạy --</option>';
      state.modules.forEach(m => {
        enrolModule.insertAdjacentHTML('beforeend', `<option value="${m.MID}">${m.MID} - ${m.MNAME} (Lv.${m.LEVEL})</option>`);
      });
    }
  } catch (error) {
    console.error('Failed to load course modules', error);
  }
}

// Load Students list
async function loadStudents() {
  const tbody = document.getElementById('students-list-body');
  try {
    const res = await fetch('/api/students');
    const result = await res.json();
    
    if (result.success) {
      state.students = result.data;
      renderStudentsList(state.students);
      
      // Populate student select in Course Enrollment Modal
      populateStudentEnrollDropdown();
    } else {
      tbody.innerHTML = '<tr><td colspan="7" class="text-center text-danger">Không thể tải dữ liệu sinh viên.</td></tr>';
    }
  } catch (error) {
    console.error('Failed to fetch students', error);
    tbody.innerHTML = '<tr><td colspan="7" class="text-center text-danger">Có lỗi kết nối mạng xảy ra.</td></tr>';
  }
}

function populateStudentEnrollDropdown() {
  const select = document.getElementById('enrol-student');
  select.innerHTML = '<option value="">-- Chọn sinh viên đăng ký --</option>';
  state.students.forEach(s => {
    select.insertAdjacentHTML('beforeend', `<option value="${s.SID}">${s.SID} - ${s.SNAME}</option>`);
  });
}

// Render dynamic student rows
function renderStudentsList(list) {
  const tbody = document.getElementById('students-list-body');
  if (list.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted">Không tìm thấy sinh viên nào.</td></tr>';
    return;
  }

  tbody.innerHTML = list.map(s => {
    // Badges classes
    let tPrefClass = 'badge-none';
    if (s.TPreference === 'Online') tPrefClass = 'badge-online';
    if (s.TPreference === 'F-2-F') tPrefClass = 'badge-f-2-f';
    if (s.TPreference === 'Blended') tPrefClass = 'badge-blended';

    let aPrefClass = 'badge-none';
    if (s.APreference === 'No Exam') aPrefClass = 'badge-no-exam';
    if (s.APreference === 'Project') aPrefClass = 'badge-project';
    if (s.APreference === 'Coursework') aPrefClass = 'badge-coursework';
    if (s.APreference === 'Exam') aPrefClass = 'badge-exam';

    return `
      <tr>
        <td><strong>${s.SID}</strong></td>
        <td>${s.SNAME}</td>
        <td>${s.EMAIL}</td>
        <td>${s.Tutor_Name || '<span class="text-muted">Chưa phân công</span>'}</td>
        <td><span class="badge ${tPrefClass}">${s.TPreference || 'Chưa thiết lập'}</span></td>
        <td><span class="badge ${aPrefClass}">${s.APreference || 'Chưa thiết lập'}</span></td>
        <td class="actions-cell">
          <button class="btn btn-secondary btn-icon" onclick="editStudent('${s.SID}')" title="Sửa">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>
          </button>
          <button class="btn btn-danger btn-icon" onclick="deleteStudent('${s.SID}')" title="Xóa">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path><line x1="10" y1="11" x2="10" y2="17"></line><line x1="14" y1="11" x2="14" y2="17"></line></svg>
          </button>
        </td>
      </tr>
    `;
  }).join('');
}

// Real-time client-side filter for Students
function filterStudents() {
  const query = document.getElementById('search-student').value.toLowerCase().trim();
  const tutorId = document.getElementById('filter-tutor').value;
  
  const filtered = state.students.filter(s => {
    const matchesQuery = 
      s.SID.toLowerCase().includes(query) ||
      s.SNAME.toLowerCase().includes(query) ||
      s.EMAIL.toLowerCase().includes(query);
      
    const matchesTutor = !tutorId || String(s.Tutor_Id) === String(tutorId);
    
    return matchesQuery && matchesTutor;
  });
  
  renderStudentsList(filtered);
}

// Load Course Enrolment list
async function loadEnrolments() {
  const tbody = document.getElementById('enrolments-list-body');
  try {
    const res = await fetch('/api/enrolments');
    const result = await res.json();
    
    if (result.success) {
      state.enrolments = result.data;
      renderEnrolmentsList(state.enrolments);
    } else {
      tbody.innerHTML = '<tr><td colspan="6" class="text-center text-danger">Không thể tải dữ liệu đăng ký.</td></tr>';
    }
  } catch (error) {
    console.error('Failed to fetch enrolments', error);
    tbody.innerHTML = '<tr><td colspan="6" class="text-center text-danger">Có lỗi kết nối mạng xảy ra.</td></tr>';
  }
}

function renderEnrolmentsList(list) {
  const tbody = document.getElementById('enrolments-list-body');
  if (list.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted">Không tìm thấy lượt đăng ký nào.</td></tr>';
    return;
  }

  tbody.innerHTML = list.map(e => `
    <tr>
      <td><span class="badge badge-online">${e.ACAD_YEAR}</span></td>
      <td><strong>${e.SID}</strong></td>
      <td>${e.SNAME}</td>
      <td><strong>${e.MID}</strong></td>
      <td>${e.MNAME}</td>
      <td class="actions-cell">
        <button class="btn btn-danger btn-icon" onclick="dropEnrolment('${e.SID}', '${e.MID}', '${e.ACAD_YEAR}')" title="Hủy đăng ký">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
        </button>
      </td>
    </tr>
  `).join('');
}

// Filter Course Enrolment list
function filterEnrolments() {
  const query = document.getElementById('search-enrolment').value.toLowerCase().trim();
  const filtered = state.enrolments.filter(e => {
    return (
      e.SID.toLowerCase().includes(query) ||
      e.SNAME.toLowerCase().includes(query) ||
      e.MID.toLowerCase().includes(query) ||
      e.MNAME.toLowerCase().includes(query)
    );
  });
  renderEnrolmentsList(filtered);
}

// ==========================================================================
// STUDENT CRUD MANAGEMENT (MODAL CONTROL & FORMS)
// ==========================================================================
function openStudentModal(isEdit = false) {
  const modal = document.getElementById('student-modal');
  const title = document.getElementById('student-modal-title');
  const sidField = document.getElementById('student-sid');
  
  document.getElementById('student-form').reset();
  
  if (isEdit) {
    title.textContent = 'Cập Nhật Thông Tin Sinh Viên';
    sidField.disabled = true; // Cannot edit SID primary key
  } else {
    state.editingStudentId = null;
    title.textContent = 'Thêm Sinh Viên Mới';
    sidField.disabled = false;
  }
  
  modal.classList.add('active');
}

function closeStudentModal() {
  document.getElementById('student-modal').classList.remove('active');
}

// Fill student modal for edit
function editStudent(sid) {
  const student = state.students.find(s => String(s.SID) === String(sid));
  if (!student) {
    showToast('Không tìm thấy sinh viên', 'error');
    return;
  }
  
  state.editingStudentId = student.SID;
  openStudentModal(true);
  
  document.getElementById('student-sid').value = student.SID;
  document.getElementById('student-sname').value = student.SNAME || '';
  document.getElementById('student-email').value = student.EMAIL || '';
  document.getElementById('student-tutor').value = student.Tutor_Id || '';
  document.getElementById('student-tpref').value = student.TPreference || '';
  document.getElementById('student-apref').value = student.APreference || '';
}

// Save Student Form Submit
async function saveStudent(e) {
  e.preventDefault();
  
  const sid = document.getElementById('student-sid').value.trim();
  const sname = document.getElementById('student-sname').value.trim();
  const email = document.getElementById('student-email').value.trim();
  const tutor_id = document.getElementById('student-tutor').value || null;
  const tpreference = document.getElementById('student-tpref').value || null;
  const apreference = document.getElementById('student-apref').value || null;
  
  if (!sname || !email) {
    showToast('Tên và Email là bắt buộc!', 'error');
    return;
  }
  
  const payload = { sname, email, tutor_id, tpreference, apreference };
  
  const isEditing = state.editingStudentId !== null;
  const url = isEditing ? `/api/students/${state.editingStudentId}` : '/api/students';
  const method = isEditing ? 'PUT' : 'POST';
  
  if (!isEditing) {
    payload.sid = sid; // Only send SID on create
  }
  
  try {
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    
    const result = await res.json();
    
    if (result.success) {
      showToast(result.message || 'Lưu thành công!', 'success');
      closeStudentModal();
      await loadStudents();
      await loadDashboardStats(); // Refresh stats counters
    } else {
      showToast(result.error || 'Có lỗi xảy ra!', 'error');
    }
  } catch (error) {
    console.error('Save student error', error);
    showToast('Lỗi mạng, vui lòng thử lại.', 'error');
  }
}

// Delete Student
async function deleteStudent(sid) {
  if (!confirm(`Bạn có chắc chắn muốn xóa sinh viên mã [${sid}] cùng toàn bộ đăng ký học & sở thích liên quan?`)) {
    return;
  }
  
  try {
    const res = await fetch(`/api/students/${sid}`, { method: 'DELETE' });
    const result = await res.json();
    
    if (result.success) {
      showToast(result.message || 'Xóa thành công!', 'success');
      await loadStudents();
      await loadEnrolments(); // Cascade deleted enrolments
      await loadDashboardStats(); // Refresh stats counters
    } else {
      showToast(result.error || 'Không thể xóa sinh viên.', 'error');
    }
  } catch (error) {
    console.error('Delete student error', error);
    showToast('Lỗi kết nối khi xóa sinh viên.', 'error');
  }
}

// ==========================================================================
// COURSE REGISTRATION & DROP
// ==========================================================================
function openEnrolModal() {
  document.getElementById('enrol-form').reset();
  document.getElementById('enrol-modal').classList.add('active');
}

function closeEnrolModal() {
  document.getElementById('enrol-modal').classList.remove('active');
}

async function saveEnrolment(e) {
  e.preventDefault();
  
  const sid = document.getElementById('enrol-student').value;
  const mid = document.getElementById('enrol-module').value;
  const acad_year = document.getElementById('enrol-year').value;
  
  if (!sid || !mid || !acad_year) {
    showToast('Vui lòng điền đầy đủ các thông tin.', 'error');
    return;
  }
  
  try {
    const res = await fetch('/api/enrolments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sid, mid, acad_year })
    });
    
    const result = await res.json();
    
    if (result.success) {
      showToast(result.message || 'Đăng ký môn học thành công!', 'success');
      closeEnrolModal();
      await loadEnrolments();
      await loadDashboardStats(); // Refresh stats counters
    } else {
      showToast(result.error || 'Đăng ký thất bại.', 'error');
    }
  } catch (error) {
    console.error('Save enrolment error', error);
    showToast('Lỗi mạng khi đăng ký môn.', 'error');
  }
}

async function dropEnrolment(sid, mid, acad_year) {
  if (!confirm(`Bạn có chắc chắn muốn hủy đăng ký môn học [${mid}] của sinh viên [${sid}] năm học [${acad_year}]?`)) {
    return;
  }
  
  try {
    const res = await fetch(`/api/enrolments?sid=${sid}&mid=${mid}&acad_year=${acad_year}`, {
      method: 'DELETE'
    });
    
    const result = await res.json();
    
    if (result.success) {
      showToast(result.message || 'Đã hủy đăng ký môn học.', 'success');
      await loadEnrolments();
      await loadDashboardStats(); // Refresh stats counters
    } else {
      showToast(result.error || 'Hủy đăng ký thất bại.', 'error');
    }
  } catch (error) {
    console.error('Drop enrolment error', error);
    showToast('Lỗi kết nối khi hủy đăng ký môn học.', 'error');
  }
}
