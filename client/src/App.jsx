import { useEffect, useState } from "react";
import { Navigate, Routes, Route } from "react-router-dom";
import { useAccount } from "./context/useAccount";
import Profile from "./pages/Profile";

import Layout from "./components/Layout";

import Dashboard from "./pages/Dashboard";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Cases from "./pages/Cases";
import AiAssistant from "./pages/AiAssistant";
import Consultations from "./pages/Consultations";

import sampleCases from "./data/sampleCases";
import { live } from "./services/session";
import CaseDetails from "./pages/CaseDetails";
import { getUpcoming, initialBookings, withConsultations } from "./services/consultations";

function App() {
  const { user } = useAccount();

  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />
      <Route path="/*" element={user ? <Workspace key={user.id ?? user.email} /> : <Navigate to="/login" replace />} />
    </Routes>
  );
}

function Workspace() {
  const [cases, setCases] = useState(live ? [] : sampleCases);
  const [bookings, setBookings] = useState(live ? [] : initialBookings);
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    const refreshTime = () => setNow(Date.now());
    const nextMinute = 60000 - (Date.now() % 60000);
    const timer = window.setTimeout(refreshTime, nextMinute);
    window.addEventListener("focus", refreshTime);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("focus", refreshTime);
    };
  }, [now]);

  const upcoming = getUpcoming(bookings, now);
  const caseViews = cases.map((item) => withConsultations(item, bookings, upcoming));

  return (
    <Routes>
      <Route element={<Layout caseCount={cases.length} />}>
        <Route index element={<Dashboard cases={caseViews} upcoming={upcoming} />} />

        <Route
          path="cases"
          element={<Cases cases={caseViews} setCases={setCases} />}
        />
        <Route
          path="cases/:id"
          element={<CaseDetails cases={caseViews} setCases={setCases} />}
        />
        <Route path="ai" element={<AiAssistant cases={caseViews} />} />
        <Route path="profile" element={<Profile cases={cases} upcoming={upcoming} />} />
        <Route path="*" element={<Navigate to="/" replace />} />
        <Route
          path="consultations"
          element={
            <Consultations
              cases={cases}
              upcoming={upcoming}
              setBookings={setBookings}
              now={now}
            />
          }
        />
      </Route>
    </Routes>
  );
}

export default App;
