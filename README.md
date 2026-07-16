# MaxLife Web - User Management System

A modern, feature-rich mock login and user management application built with Next.js 15, TypeScript, and Tailwind CSS.

## Features

### 🔐 Authentication
- Mock login system with email/password authentication
- Session persistence using localStorage
- Protected routes with automatic redirects
- Logout functionality with smooth transitions

### 👥 User Management
- **View Users**: Responsive table with avatar initials
- **Add Users**: Modal form with validation
- **Edit Users**: Update user information inline
- **Delete Users**: Remove users with confirmation dialog
- **Search**: Real-time search by name or email
- **Filter**: Filter users by role (Admin/User/All)
- **Sort**: Sortable columns (Name, Email, Role, Created Date)
- **Pagination**: Navigate through users with page controls
- Role-based user types (Admin/User)
- User creation timestamps

### 📊 Dashboard Analytics
- **Total Users**: Count of all users in the system
- **Admin Count**: Number of administrator accounts
- **Regular Users**: Count of standard user accounts
- **Recent Users**: Users added in the last 30 days

### 🎨 UI/UX
- Modern, responsive design with Tailwind CSS
- Dark mode support with smooth transitions
- Colorful avatar placeholders with user initials
- Animated modals and transitions
- Gradient text effects
- Mobile-friendly interface
- Loading states and error handling
- Hover effects and interactive elements

## Getting Started

### Prerequisites
- Node.js 20+ installed
- npm or yarn package manager

### Installation

1. Install dependencies:
```bash
npm install
```

2. Run the development server:
```bash
npm run dev
```

3. Open [http://localhost:3000](http://localhost:3000) in your browser

### MQTT Live Updates (Template / Placeholder)

The dashboard now includes an MQTT template for live vehicle updates and traffic controller state updates.

1. Copy `.env.example` to `.env.local`
2. Replace these placeholder values with your real broker/topic:
	 - `NEXT_PUBLIC_MQTT_BROKER_URL` (default: `ws://192.168.4.85:8083/mqtt`)
	 - `NEXT_PUBLIC_MQTT_TOPIC_PREFIX` (default: `maxlife/v1`)
3. Restart the dev server after changing env vars.

For polyline publishing endpoint, you can configure a separate API host:
- `NEXT_PUBLIC_POLYLINE_API_BASE_URL` (default: `http://192.168.4.85:19082/api/v1`)

Expected MQTT payload (JSON):

```json
{
	"user_id": "U123",
	"session_id": "SESS_99",
	"event": "ARRIVING",
	"timestamp": "1740050000",
	"location": { "lat": 3.139, "lng": 101.686 },
	"navigation": {
		"origin": { "lat": 3.10, "lng": 101.60 },
		"target": { "lat": 3.20, "lng": 101.70 },
		"distance": "4.2km",
		"eta": "8 mins"
	},
	"controller_id": "TL_05"
}
```

Notes:
- If broker/topic are still placeholders, MQTT is safely disabled.
- When connected, incoming messages update live controller status, ETA/distance display, and live vehicle position on the map.

### Login Credentials

The application connects to the MaxLife REST API for authentication:

**API Endpoint**: `http://192.168.4.85:8080/maxlife-rest/api/v1/admin/login/webApp`
<!-- Old development endpoint: http://192.168.1.137:8080/maxlife-rest/api/v1/admin/login/webApp -->

**Login Credentials**:
- **Username**: `Admin_Max`
- **Password**: `Max@123`

The API returns a JWT token and user information which is stored in localStorage for session management.

## Project Structure

```
maxlife-web/
├── app/
│   ├── dashboard/
│   │   └── page.tsx          # User management dashboard
│   ├── login/
│   │   └── page.tsx          # Login page
│   ├── globals.css           # Global styles with animations
│   ├── layout.tsx            # Root layout with AuthProvider
│   └── page.tsx              # Home page (redirects)
├── contexts/
│   └── AuthContext.tsx       # Authentication context with API integration
├── lib/
│   └── api.ts                # API utilities and configuration
├── types/
│   └── user.ts               # TypeScript type definitions
└── package.json
```

## Technologies Used

- **Next.js 15** - React framework with App Router
- **TypeScript** - Type-safe JavaScript
- **Tailwind CSS** - Utility-first CSS framework
- **React 19** - UI library
- **ESLint** - Code linting

## Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm start` - Start production server
- `npm run lint` - Run ESLint

## Features in Detail

### Authentication System
The app integrates with the MaxLife REST API for authentication:
- **API Endpoint**: `POST /admin/login/webApp`
- **Request Body**: `{ userName: string, pwd: string }`
- **Response**: JWT token and user information
- Stores JWT token and user session in localStorage
- Provides a React Context for auth state management
- Automatically redirects based on authentication status
- Token is included in future API requests via Authorization header

### User Management Dashboard
The enhanced dashboard provides:
- **Statistics Cards**: Visual overview of user metrics at a glance
- **Search Functionality**: Real-time filtering as you type
- **Role Filtering**: Quick filter dropdown for Admin/User/All
- **Sortable Columns**: Click column headers to sort ascending/descending
- **Pagination**: Navigate through large user lists (5 users per page)
- **Avatar Initials**: Colorful avatar circles with user initials
- **CRUD Operations**: Full Create, Read, Update, Delete functionality
- **Responsive Table**: Horizontal scroll on mobile devices
- **Empty States**: Helpful messages when no users match filters

### User Actions
- **Add Users**: Click "Add User" button to open animated modal form
- **Edit Users**: Click "Edit" on any user row to modify information
- **Delete Users**: Click "Delete" to remove a user (with confirmation dialog)
- **Search Users**: Type in search box to filter by name or email
- **Filter by Role**: Use dropdown to show only Admins or Users
- **Sort Data**: Click any column header to sort the table

### Responsive Design
- Mobile-first approach with breakpoints
- Adapts seamlessly to different screen sizes
- Touch-friendly interface with proper spacing
- Accessible form controls and ARIA labels
- Optimized for tablets and desktop displays

## License

This is a demo project for Maxlife.

