import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider } from '../context/ThemeContext';
import { ToastProvider } from '../context/ToastContext';
import { AuthProvider } from '../context/AuthContext';
import { SocketProvider } from '../context/SocketContext';
import LoginPage from '../pages/LoginPage';
import RegisterPage from '../pages/RegisterPage';
import SmartAutomationPage from '../pages/SmartAutomationPage';
import api from '../services/api';

vi.mock('../services/api', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    default: {
      get: vi.fn(),
      post: vi.fn(),
      put: vi.fn(),
      patch: vi.fn(),
      delete: vi.fn(),
      interceptors: {
        request: { use: vi.fn() },
        response: { use: vi.fn() },
      },
    },
  };
});

function renderWithProviders(ui, { route = '/' } = {}) {
  return render(
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <SocketProvider>
            <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
          </SocketProvider>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

describe('E-School 360 Frontend Interactions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('switches login role tabs and updates email & submit button label', () => {
    renderWithProviders(<LoginPage />);

    expect(screen.getByRole('button', { name: /Sign In as Admin/i })).toBeInTheDocument();
    const teacherTab = screen.getByRole('tab', { name: /Teacher/i });
    fireEvent.click(teacherTab);

    expect(screen.getByDisplayValue('priya.nair@eschool360.edu')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Sign In as Teacher/i })).toBeInTheDocument();

    const studentTab = screen.getByRole('tab', { name: /Student/i });
    fireEvent.click(studentTab);
    expect(screen.getByDisplayValue('aarav.sharma@eschool360.edu')).toBeInTheDocument();
  });

  it('toggles Light and Dark theme on LoginPage', () => {
    renderWithProviders(<LoginPage />);
    const toggleBtn = screen.getByRole('button', { name: /Switch to dark theme/i });
    fireEvent.click(toggleBtn);
    expect(document.documentElement.classList.contains('dark')).toBe(true);

    const lightBtn = screen.getByRole('button', { name: /Switch to light theme/i });
    fireEvent.click(lightBtn);
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });

  it('prevents public admin role selection on RegisterPage', () => {
    renderWithProviders(<RegisterPage />);
    const roleSelect = screen.getByLabelText(/Account Role/i);
    const options = Array.from(roleSelect.querySelectorAll('option')).map((o) => o.value);
    expect(options).toEqual(['student', 'teacher']);
    expect(options).not.toContain('admin');
  });

  it('renders SmartAutomationPage simulation notice, offline disabled state, and event history', async () => {
    api.get.mockImplementation((url) => {
      if (url === '/classrooms') {
        return Promise.resolve({
          data: {
            mqtt: { mode: 'simulation', simulationActive: true, hardwareConnected: false },
            data: [
              {
                _id: 'r1',
                roomCode: 'Room 304',
                name: 'Room 304 — Physics Lab',
                building: 'Science Wing',
                capacity: 40,
                currentOccupancy: 34,
                assignedGrade: 'Grade 10-A',
                temperature: 22,
                energyProfile: 'Eco Auto',
                gatewayOnline: true,
                status: 'Online',
                canControl: true,
                devices: {
                  lights: { isOn: true, brightness: 75 },
                  fan: { isOn: true, speed: 'Medium' },
                  projector: { isOn: true, inputSource: 'HDMI-1', lampLife: 92 },
                  smartBoard: { isOnline: true, touchActive: true, firmware: 'v4.8.2-LTS' },
                },
              },
              {
                _id: 'r2',
                roomCode: 'Room 402',
                name: 'Room 402 — Bio Lab',
                building: 'Science Wing',
                capacity: 36,
                currentOccupancy: 0,
                assignedGrade: 'Grade 11-A',
                temperature: 24,
                energyProfile: 'Standby',
                gatewayOnline: false,
                status: 'Offline',
                canControl: true,
                devices: {
                  lights: { isOn: false, brightness: 0 },
                  fan: { isOn: false, speed: 'Low' },
                  projector: { isOn: false, inputSource: 'HDMI-1', lampLife: 41 },
                  smartBoard: { isOnline: false, touchActive: false, firmware: 'v4.7.9-LTS' },
                },
              },
            ],
          },
        });
      }
      if (url.includes('/events')) {
        return Promise.resolve({
          data: {
            data: [
              {
                _id: 'e1',
                action: 'Applied "Eco Auto" preset',
                source: 'simulation',
                status: 'acknowledged',
                details: 'Lights 70%, Temp 23°C',
                actorName: 'Dr. Priya Nair',
                createdAt: new Date().toISOString(),
              },
            ],
          },
        });
      }
      return Promise.resolve({ data: { data: [] } });
    });

    renderWithProviders(<SmartAutomationPage />);

    await waitFor(() => {
      expect(screen.getByText(/Simulated Smart Gateway Mode/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Device Event History/i)).toBeInTheDocument();
    expect(screen.getByText(/Applied "Eco Auto" preset/i)).toBeInTheDocument();

    // Switch to offline Room 402 and verify offline warning + disabled temperature button
    fireEvent.click(screen.getByRole('button', { name: /Room 402 — Bio Lab/i }));
    await waitFor(() => {
      expect(screen.getByText(/Room 402 Gateway Offline/i)).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: /Increase temperature/i })).toBeDisabled();
  });
});
