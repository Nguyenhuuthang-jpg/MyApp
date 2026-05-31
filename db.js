const { Pool } = require("pg");

const pool = new Pool({
  user: "avnadmin",
  password: "process.env.AIVEN_PASSWORD",
  host: "pg-1f034ceb-wed12.l.aivencloud.com",
  port: 26898,
  database: "defaultdb",
  ssl: {
    rejectUnauthorized: false,
  },
});

// Test connection on startup
pool.connect((err, client, release) => {
  if (err) {
    console.error("Error connecting to Aiven PostgreSQL database:", err.stack);
  } else {
    console.log("Connected to Aiven PostgreSQL cloud database successfully.");
    release();
  }
});

// Dynamic query translator from sqlite ? to postgres $1, $2, $3...
const translateSql = (sql) => {
  let index = 1;
  return sql.replace(/\?/g, () => `$${index++}`);
};

const query = async (sql, params = []) => {
  const pgSql = translateSql(sql);
  const res = await pool.query(pgSql, params);
  return res.rows;
};

const get = async (sql, params = []) => {
  const pgSql = translateSql(sql);
  const res = await pool.query(pgSql, params);
  return res.rows[0] || null;
};

const run = async (sql, params = []) => {
  const pgSql = translateSql(sql);
  const res = await pool.query(pgSql, params);
  return { id: null, changes: res.rowCount };
};

// Initialize schema and seed data in PostgreSQL
const initDatabase = async () => {
  try {
    // Check if the 'tutor' table exists in the public schema
    const tableCheck = await pool.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name = 'tutor'
      );
    `);

    const exists = tableCheck.rows[0].exists;
    if (!exists) {
      console.log("PostgreSQL database not initialized. Creating tables...");

      const ddlQueries = [
        // 1. TUTOR
        `CREATE TABLE TUTOR (
          Tut_Id VARCHAR(10) NOT NULL,
          TName VARCHAR(45) NOT NULL,
          DoB DATE NOT NULL,
          HOURS DOUBLE PRECISION, 
          PRIMARY KEY (Tut_Id)
        );`,

        // 2. STUDENT
        `CREATE TABLE STUDENT (
          SID VARCHAR(10) NOT NULL, 
          SNAME VARCHAR(30),
          EMAIL VARCHAR(30),
          Tutor_Id VARCHAR(10) NULL, 
          PRIMARY KEY (SID),
          FOREIGN KEY (Tutor_Id) REFERENCES TUTOR (Tut_Id) ON DELETE SET NULL ON UPDATE CASCADE
        );`,

        // 3. MODULES
        `CREATE TABLE MODULES (
          MID VARCHAR(15) NOT NULL, 
          MNAME VARCHAR(40),
          LEVEL VARCHAR(2),
          TUTOR_Tut_Id VARCHAR(10), 
          PRIMARY KEY (MID),
          FOREIGN KEY (TUTOR_Tut_Id) REFERENCES TUTOR (Tut_Id) ON UPDATE CASCADE ON DELETE SET NULL
        );`,

        // 4. STUDENT_ENROLEMENT
        `CREATE TABLE STUDENT_ENROLEMENT (
          SID VARCHAR(10) NOT NULL, 
          MID VARCHAR(15) NOT NULL, 
          ACAD_YEAR VARCHAR(10) NOT NULL,
          PRIMARY KEY (SID, MID, ACAD_YEAR),
          FOREIGN KEY (SID) REFERENCES STUDENT(SID) ON DELETE CASCADE,
          FOREIGN KEY (MID) REFERENCES MODULES(MID) ON DELETE CASCADE
        );`,

        // 5. TOPICS
        `CREATE TABLE TOPICS (
          TId INT NOT NULL,
          Tdesc VARCHAR(100) NULL,
          Mod_Id VARCHAR(15) NULL,
          PRIMARY KEY (TId),
          FOREIGN KEY (Mod_Id) REFERENCES MODULES (MID) ON DELETE CASCADE ON UPDATE CASCADE
        );`,

        // 6. LEARN_PREFERENCE
        `CREATE TABLE LEARN_PREFERENCE (
          TPreference VARCHAR(50) NULL,
          APreference VARCHAR(50) NULL,
          Stud_Id VARCHAR(10) NULL,  
          FOREIGN KEY (Stud_Id) REFERENCES STUDENT (SID) ON DELETE CASCADE ON UPDATE CASCADE
        );`,
      ];

      // Execute DDL statements sequentially
      for (const ddl of ddlQueries) {
        await pool.query(ddl);
      }
      console.log("PostgreSQL tables created successfully.");

      // Seeding
      console.log("Seeding data into TUTOR...");
      const tutors = [
        ["1000", "Rong Yang", "1982-01-01", 4],
        ["1001", "Kun Wei", "1987-01-01", 3],
        ["1002", "Kamran Soomro", "1985-01-01", 4],
        ["1003", "Jun Hong", "1970-01-01", 1],
        ["1004", "Zaheer Khan", "1980-01-10", null],
        ["1005", "Martin Serpell", "1981-01-31", null],
        ["1006", "Elias Piminides", "1980-02-02", null],
        ["1007", "Jim Smith", "1970-02-02", null],
        ["1008", "Barkha Javed", "1995-01-01", null],
        ["1009", "Shelan Jeawak", "1995-02-02", null],
      ];
      for (const t of tutors) {
        await pool.query(
          "INSERT INTO TUTOR (Tut_Id, TName, DoB, HOURS) VALUES ($1, $2, $3, $4)",
          t,
        );
      }

      console.log("Seeding data into STUDENT...");
      const students = [
        ["1000", "Abdul Basit Chaudhry", "abc@abc.com", "1003"],
        ["1001", "Daniel Everret Fernandes", "def@def.com", "1000"],
        ["1002", "Gigi Hadi Ingram", "ghi@ghi.com", "1001"],
        ["1003", "Jacob Knowle Lewis", "jkl@jkl.com", "1002"],
        ["1004", "Martin Newton Oolu", "mno@mno.com", "1002"],
        ["1005", "Patrick Quinn Rogers", "pqr@pqr.com", "1002"],
        ["1006", "Shabaz Tanveer Ucch", "stu@stu.com", "1001"],
        ["1007", "Umar Victor Qayyum", "uvq@stu.com", "1001"],
        ["1008", "Qais Russell Stuart", "qrs@qrs.com", "1000"],
        ["1009", "Rachel Shaw Trump", "rst@rst.com", "1000"],
        ["1010", "Tania Uno Victoria", "tuv@tuv.com", "1000"],
        ["1011", "Umber Vishal Xavier", "uvx@uvx.com", "1002"],
        ["1012", "James Baker", "jb@jb.com", null],
      ];
      for (const s of students) {
        await pool.query(
          "INSERT INTO STUDENT (SID, SNAME, EMAIL, Tutor_Id) VALUES ($1, $2, $3, $4)",
          s,
        );
      }

      console.log("Seeding data into MODULES...");
      const modules = [
        ["101", "Web Programming", "1", "1004"],
        ["102", "Web Design", "1", "1000"],
        ["103", "CMS", "1", "1000"],
        ["104", "E-Commerce", "1", "1000"],
        ["105", "Advanced Programming", "2", "1002"],
        ["106", "Advanced Databases", "2", "1006"],
        ["107", "Artificial Intelligence", "2", "1005"],
        ["108", "Machine Learning", "2", "1005"],
        ["109", "Data Science", "2", "1002"],
        ["110", "Project Workshops", "3", "1006"],
        ["111", "Data Analytics and Visualisation", "3", "1002"],
        ["112", "Distributed and Parallel computing", "3", "1004"],
        ["114", "Cyber Security", "3", "1006"],
        ["115", "Deep Learning", "3", "1002"],
        ["116", "Computing Project", "3", "1004"],
        ["117", "Placement", "3", "1001"],
        ["118", "Requirements Engineering", "3", "1001"],
        ["119", "Web Development and DB", "1", null],
        ["120", "Networks", "3", null],
      ];
      for (const m of modules) {
        await pool.query(
          "INSERT INTO MODULES (MID, MNAME, LEVEL, TUTOR_Tut_Id) VALUES ($1, $2, $3, $4)",
          m,
        );
      }

      console.log("Seeding data into STUDENT_ENROLEMENT...");
      const enrolments = [
        ["1000", "101", "2014-2015"],
        ["1000", "102", "2014-2015"],
        ["1001", "101", "2014-2015"],
        ["1001", "103", "2014-2015"],
        ["1001", "104", "2014-2015"],
        ["1002", "104", "2014-2015"],
        ["1000", "105", "2015-2016"],
        ["1000", "106", "2015-2016"],
        ["1001", "107", "2015-2016"],
        ["1001", "108", "2015-2016"],
        ["1002", "103", "2015-2016"],
        ["1002", "105", "2015-2016"],
        ["1003", "110", "2015-2016"],
        ["1003", "111", "2015-2016"],
        ["1004", "103", "2015-2016"],
        ["1004", "105", "2015-2016"],
        ["1004", "110", "2015-2016"],
        ["1004", "115", "2015-2016"],
        ["1005", "117", "2016-2017"],
        ["1006", "117", "2017-2018"],
        ["1007", "117", "2017-2018"],
        ["1005", "116", "2018-2019"],
        ["1007", "116", "2018-2019"],
        ["1007", "115", "2018-2019"],
        ["1007", "114", "2018-2019"],
      ];
      for (const e of enrolments) {
        await pool.query(
          "INSERT INTO STUDENT_ENROLEMENT (SID, MID, ACAD_YEAR) VALUES ($1, $2, $3)",
          e,
        );
      }

      console.log("Seeding data into TOPICS...");
      const topics = [
        [1, "conceputal datamodel", "106"],
        [2, "logical datamodel", "106"],
        [3, "physical datamodel", "106"],
        [4, "relational datamodel", "106"],
        [5, "SQL", "106"],
        [6, "NoSQL", "106"],
        [7, "Flask", "101"],
        [8, "HTML", "101"],
        [9, "JavaScript", "101"],
        [10, "OOP", "105"],
        [11, "Web Security", "101"],
        [12, "Responsive Design", "102"],
        [13, "Responsive Design", "101"],
        [14, "Lambda Functions", "105"],
        [15, "SDLC", "110"],
        [16, "Data management", "103"],
        [17, "Data management", "104"],
        [18, "Data management", "106"],
        [19, "Data management", "107"],
        [20, "Data management", "108"],
        [21, "Data management", "109"],
        [22, "Data management", "111"],
        [23, "Data management", "114"],
        [24, "Data management", "115"],
        [25, "Data management", "118"],
        [26, "Project management", "117"],
        [27, "Software processes", "117"],
        [28, "Software processes", "116"],
        [29, "HTTP request and response", null],
      ];
      for (const tp of topics) {
        await pool.query(
          "INSERT INTO TOPICS (TId, Tdesc, Mod_Id) VALUES ($1, $2, $3)",
          tp,
        );
      }

      console.log("Seeding data into LEARN_PREFERENCE...");
      const preferences = [
        ["Online", "No Exam", "1000"],
        ["Online", "Project", "1001"],
        ["F-2-F", "Project", "1002"],
        ["Blended", "No Exam", "1003"],
        ["F-2-F", "Coursework", "1004"],
      ];
      for (const p of preferences) {
        await pool.query(
          "INSERT INTO LEARN_PREFERENCE (TPreference, APreference, Stud_Id) VALUES ($1, $2, $3)",
          p,
        );
      }

      console.log("PostgreSQL database initialization successfully completed!");
    } else {
      console.log(
        "PostgreSQL tables already exist. Skipping creation & seeding.",
      );
    }
  } catch (err) {
    console.error("Error during PostgreSQL database initialization:", err);
  }
};

initDatabase();

module.exports = {
  query,
  get,
  run,
  pool,
};
