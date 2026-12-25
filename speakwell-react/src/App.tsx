import { useEffect } from "react";
import { HashRouter, Route, Routes } from "react-router-dom";
import { Layout } from "@/components/Layout";
import { GuidePage } from "@/components/WelcomeVideo";
import { Toaster } from "@/components/ui/toast";
import { setLang } from "@/lib/i18n";
import { LearnerProvider, useLearner } from "@/lib/store";
import { Dashboard } from "@/pages/Dashboard";
import { FlashcardHub, Flashcards } from "@/pages/Flashcards";
import { Categories, LessonDetail, Levels } from "@/pages/Learn";
import { ListeningPage } from "@/pages/Listening";
import { PractisePage } from "@/pages/Practise";
import { TodayPage } from "@/pages/Today";
import { LevelTest } from "@/pages/LevelTest";
import { NotFound } from "@/pages/NotFound";
import { Quiz, QuizHub } from "@/pages/Quiz";
import { RolePlay, RolePlayHub } from "@/pages/RolePlay";
import { Speaking, SpeakingHub } from "@/pages/Speaking";
import { WritingPage } from "@/pages/Writing";
import { Favorites, Profile, ProgressPage, Review, SettingsPage } from "@/pages/You";

function Theme() {
  const { settings } = useLearner();
  useEffect(() => {
    const root = document.documentElement;
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      root.classList.toggle("dark", settings.theme === "system" ? mq.matches : settings.theme === "dark");
    };
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [settings.theme]);
  return null;
}
/** Changing language redraws every page, so plain t() calls stay correct. */
function Pages() {
  const { settings } = useLearner();
  setLang(settings.language);
  useEffect(() => { document.documentElement.lang = settings.language; }, [settings.language]);
  return (
    <>
      <Theme />
      <HashRouter key={settings.language}>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Dashboard />} />
            <Route path="guide" element={<GuidePage />} />
            <Route path="levels" element={<Levels />} />
            <Route path="levels/:level" element={<Levels />} />
            <Route path="categories" element={<Categories />} />
            <Route path="lessons/:slug" element={<LessonDetail />} />
            <Route path="flashcards" element={<FlashcardHub />} />
            <Route path="flashcards/:set" element={<Flashcards />} />
            <Route path="quiz" element={<QuizHub />} />
            <Route path="quiz/:set" element={<Quiz />} />
            <Route path="speaking" element={<SpeakingHub />} />
            <Route path="speaking/:slug" element={<Speaking />} />
            <Route path="role-play" element={<RolePlayHub />} />
            <Route path="role-play/:id" element={<RolePlay />} />
            <Route path="today" element={<TodayPage />} />
            <Route path="practise" element={<PractisePage />} />
            <Route path="listening" element={<ListeningPage />} />
            <Route path="listening/:set" element={<ListeningPage />} />
            <Route path="writing" element={<WritingPage />} />
            <Route path="writing/:set" element={<WritingPage />} />
            <Route path="level-test" element={<LevelTest />} />
            <Route path="progress" element={<ProgressPage />} />
            <Route path="favorites" element={<Favorites />} />
            <Route path="review" element={<Review />} />
            <Route path="profile" element={<Profile />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </HashRouter>
    </>
  );
}
export function App() {
  return <LearnerProvider><Pages /><Toaster /></LearnerProvider>;
}
