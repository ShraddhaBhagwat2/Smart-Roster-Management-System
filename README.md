# Smart Roster Management System

A full-stack web application developed as part of the DataStraw Tech Internship Assessment. It helps organizations manage employees, brands, processes, assignments, and work schedules while handling staffing requirements, employee availability, and scheduling conflicts.

The system generates rosters based on configured rules and provides analytics to help identify staffing gaps and coverage.

## Live Application & Demo
- **Live App:** https://smart-roster-management-system-wine.vercel.app
- **Backend API:** https://smart-roster-management-system-ebzq.onrender.com
- **API Documentation:** https://smart-roster-management-system-ebzq.onrender.com/docs
- **GitHub Repository:** https://github.com/ShraddhaBhagwat2/Smart-Roster-Management-System
- **Demo Video:** https://drive.google.com/file/d/1C4OYE0AXw2A8SiS8kcOfnDfAXXnF6FZO/view?usp=sharing

## Tech Stack
- **Frontend:** React, JavaScript, Vite, Tailwind CSS
- **Backend:** Python, FastAPI, SQLAlchemy
- **Database:** SQLite (local development), PostgreSQL (deployment)
- **Deployment:** Vercel (frontend), Render (backend and database)

## Features
- Employee, pod, brand, and process management
- Assignment management with primary and backup employee mappings
- Configurable working rules and daily staffing requirements
- Monthly roster generation based on staffing needs and availability
- Manual roster allocation editing and deletion
- Leave, holiday, weekly-off, and comp-off validation
- Employee overlap and duplicate allocation detection
- Roster analytics with filters for month, year, pod, brand, process, and employee
- Staffing coverage, scheduled allocations, and shortage reporting

## How the System Works
The application stores employee details, organizational pods, brands, processes, assignments, and working rules in a relational database. These records define which employees can work on which processes and what staffing requirements need to be met.

When a roster is generated, the backend considers configured assignments, working rules, employee availability, and staffing requirements. Validation checks help prevent invalid allocations, while analytics highlight coverage gaps and staffing shortages. Users can also make manual changes where required.

## Assessment Questions

### 1. How are employees, brands, processes, pods, and relationships modeled?
The system uses separate database tables for employees, pods, brands, processes, assignments, working rules, leaves, holidays, and roster allocations. Assignments connect employees with brands and processes, while pods help organize employees and operations. This structure keeps the data manageable and supports future expansion.

### 2. How is the roster generated, and how are constraints checked?
Roster generation uses configured assignments, working rules, and staffing requirements to create allocations. The system validates employee availability, weekly offs, approved leaves, holidays, duplicate assignments, and overlapping schedules. Staffing analytics help identify unmet requirements.

### 3. Can one employee handle multiple resources or brands?
Yes. An employee can be assigned to multiple brands and processes, provided the assignments are configured and the resulting schedule does not create conflicting allocations.

### 4. What happens if an employee is unavailable on a required workday?
The system checks availability before accepting an allocation. If the employee is on approved leave, weekly off, or otherwise unavailable, the allocation is rejected rather than silently scheduling them. The remaining staffing requirement can be identified through roster analytics.

### 5. How are conflicting requirements or insufficient staffing handled?
The system validates conflicting allocations and prevents invalid scheduling. If the available workforce cannot meet a staffing requirement, the roster analytics show the resulting gap or shortage instead of treating the requirement as fulfilled.

### 6. What is automated, and what remains under human control?
Roster generation and validation are automated based on configured rules. Managers retain control over employee assignments, staffing requirements, working rules, and manual roster changes. This allows the system to handle repetitive scheduling while keeping operational decisions flexible.

### 7. What changes would be needed if the number of teams or brands doubled?
The existing relational structure supports adding more employees, pods, brands, and processes without redesigning the core system. For larger workloads, I would focus on database indexing, query optimization, more efficient roster generation, pagination, and improved performance monitoring.

### 8. What would I improve first if given another week?
I would focus on improving roster generation efficiency, adding more automated test coverage, refining the analytics interface, and strengthening validation for complex staffing scenarios. I would also improve the user experience with clearer error messages and more detailed roster reports.

## Running Locally

### Prerequisites
- Python 3.10+
- Node.js and npm
- Git

### Backend
```bash
git clone https://github.com/ShraddhaBhagwat2/Smart-Roster-Management-System.git
cd Smart-Roster-Management-System

cd backend
python -m venv venv
```

Activate the virtual environment:

**Windows**
```bash
venv\Scripts\activate
```

Install dependencies and start the backend:
```bash
pip install -r requirements.txt
uvicorn main:app --reload
```

The backend will run at `http://127.0.0.1:8000`. API documentation is available at `http://127.0.0.1:8000/docs`.

### Frontend
Open another terminal:
```bash
cd frontend
npm install
npm run dev
```

The frontend will run at `http://localhost:5173`.

## Future Improvements
- More advanced roster optimization
- Automated testing for additional scheduling scenarios
- Role-based access and authentication
- Exportable roster and analytics reports
- Performance improvements for larger organizations

## Conclusion
This project brings employee management, staffing requirements, roster generation, and validation into a single application. It aims to make scheduling more structured and transparent while allowing managers to review coverage, handle changes, and identify staffing issues.
