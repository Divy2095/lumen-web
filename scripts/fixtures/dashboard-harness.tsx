import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router";
import { AuthPage } from "../../app/auth/page";
import Dashboard from "../../app/routes/dashboard";
import { AuthProvider } from "../../app/auth/provider";
import { AccountControl } from "../../app/auth/account";
import "../../app/styles.css";
import "../../app/dashboard/workspace.css";

createRoot(document.getElementById("root")!).render(
  <BrowserRouter basename="/lumen-web/">
    <AuthProvider><div className="workspace-scope">
      <main id="main" tabIndex={-1}>
        <Routes>
          <Route path="/dashboard/" element={<><AccountControl /><Dashboard /></>} />
          <Route path="/sign-in/" element={<AuthPage mode="sign-in" />} />
        </Routes>
      </main>
    </div></AuthProvider>
  </BrowserRouter>,
);
