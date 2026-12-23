import { Route, Routes } from "react-router-dom";
import { Layout, RequireAuth } from "./components/ui";
import { Courses, Landing, LinePage } from "./pages/Public";
import { CoursePage, LessonPage, ProjectPage } from "./pages/Learn";
import { AccountPage, Forgot, Home, Join, ResetPassword, SignIn } from "./pages/Account";
import { Admin, CertificatePage, Privacy, TrackCertificatePage, Trainer } from "./pages/Staff";
import NotFound from "./pages/NotFound";

export default function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/courses" element={<Courses />} />
        <Route path="/lines/:slug" element={<LinePage />} />
        <Route path="/courses/:id" element={<CoursePage />} />
        <Route path="/courses/:id/lessons/:n" element={<LessonPage />} />
        <Route path="/courses/:id/project" element={<ProjectPage />} />
        <Route path="/certificate/:code" element={<CertificatePage />} />
        <Route path="/track-certificate/:code" element={<TrackCertificatePage />} />
        <Route path="/join" element={<Join />} />
        <Route path="/sign-in" element={<SignIn />} />
        <Route path="/forgot-password" element={<Forgot />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/home" element={<RequireAuth><Home /></RequireAuth>} />
        <Route path="/account" element={<RequireAuth><AccountPage /></RequireAuth>} />
        <Route path="/trainer" element={<RequireAuth staff><Trainer /></RequireAuth>} />
        <Route path="/admin" element={<RequireAuth admin><Admin /></RequireAuth>} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Layout>
  );
}
