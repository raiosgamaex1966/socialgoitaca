import { lazy, Suspense } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SidebarStateProvider } from "@/hooks/useSidebarState";
import { AuthProvider } from "@/hooks/useAuth";
import { OnlinePresenceProvider } from "@/hooks/useOnlinePresence";
import ProtectedRoute from "@/components/ProtectedRoute";
import AppLayout from "@/components/AppLayout";
import { useCustomCodeInjection } from "@/hooks/useCustomCodeInjection";

const Index = lazy(() => import("./pages/Index.tsx"));
const Auth = lazy(() => import("./pages/Auth.tsx"));
const Profile = lazy(() => import("./pages/Profile.tsx"));
const Friends = lazy(() => import("./pages/Friends.tsx"));
const Marketplace = lazy(() => import("./pages/Marketplace.tsx"));
const ListingDetail = lazy(() => import("./pages/ListingDetail.tsx"));
const Messages = lazy(() => import("./pages/Messages.tsx"));
const Saved = lazy(() => import("./pages/Saved.tsx"));
const Notifications = lazy(() => import("./pages/Notifications.tsx"));
const Memories = lazy(() => import("./pages/Memories.tsx"));
const Groups = lazy(() => import("./pages/Groups.tsx"));
const GroupDetail = lazy(() => import("./pages/GroupDetail.tsx"));
const GroupInvite = lazy(() => import("./pages/GroupInvite.tsx"));
const Pages = lazy(() => import("./pages/Pages.tsx"));
const PageDetail = lazy(() => import("./pages/PageDetail.tsx"));
const Events = lazy(() => import("./pages/Events.tsx"));
const EventDetail = lazy(() => import("./pages/EventDetail.tsx"));
const SafetyCenter = lazy(() => import("./pages/SafetyCenter.tsx"));
const Moderation = lazy(() => import("./pages/Moderation.tsx"));
const Settings = lazy(() => import("./pages/Settings.tsx"));
const ActivityLog = lazy(() => import("./pages/ActivityLog.tsx"));
const Reels = lazy(() => import("./pages/Reels.tsx"));
const Watch = lazy(() => import("./pages/Watch.tsx"));
const Advertising = lazy(() => import("./pages/Advertising.tsx"));
const Credits = lazy(() => import("./pages/Credits.tsx"));
const CmsPage = lazy(() => import("./pages/CmsPage.tsx"));
const ModeratorPanel = lazy(() => import("./pages/ModeratorPanel.tsx"));
const ResetPassword = lazy(() => import("./pages/ResetPassword.tsx"));
const Hashtag = lazy(() => import("./pages/Hashtag.tsx"));
const NotFound = lazy(() => import("./pages/NotFound.tsx"));
const Setup = lazy(() => import("./pages/Setup.tsx"));
const InstallApp = lazy(() => import("./pages/InstallApp.tsx"));

const queryClient = new QueryClient();

const RouteFallback = () => (
  <div className="flex min-h-[40vh] items-center justify-center">
    <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
  </div>
);

const App = () => {
  useCustomCodeInjection();
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <AuthProvider>
            <OnlinePresenceProvider>
              <SidebarStateProvider>
                <Suspense fallback={<RouteFallback />}>
                  <Routes>
                    <Route path="/setup" element={<Setup />} />
                    <Route path="/auth" element={<Auth />} />
                    <Route path="/reset-password" element={<ResetPassword />} />
                    <Route path="/install" element={<InstallApp />} />
                    <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
                      <Route path="/" element={<Index />} />
                      <Route path="/profile" element={<Profile />} />
                      <Route path="/profile/:userId" element={<Profile />} />
                      <Route path="/friends" element={<Friends />} />
                      <Route path="/marketplace" element={<Marketplace />} />
                      <Route path="/marketplace/:listingId" element={<ListingDetail />} />
                      <Route path="/messages" element={<Messages />} />
                      <Route path="/saved" element={<Saved />} />
                      <Route path="/notifications" element={<Notifications />} />
                      <Route path="/memories" element={<Memories />} />
                      <Route path="/events" element={<Events />} />
                      <Route path="/events/:eventId" element={<EventDetail />} />
                      <Route path="/groups" element={<Groups />} />
                      <Route path="/groups/:groupId" element={<GroupDetail />} />
                      <Route path="/groups/invite/:code" element={<GroupInvite />} />
                      <Route path="/pages" element={<Pages />} />
                      <Route path="/pages/:slug" element={<PageDetail />} />
                      <Route path="/safety" element={<SafetyCenter />} />
                      <Route path="/settings" element={<Settings />} />
                      <Route path="/activity-log" element={<ActivityLog />} />
                      <Route path="/reels" element={<Reels />} />
                      <Route path="/watch" element={<Watch />} />
                      <Route path="/advertising" element={<Advertising />} />
                      <Route path="/credits" element={<Credits />} />
                      <Route path="/hashtag/:tag" element={<Hashtag />} />
                      <Route path="/page/:slug" element={<CmsPage />} />
                    </Route>
                    <Route path="/admin" element={<ProtectedRoute requiredRole="admin"><Moderation /></ProtectedRoute>} />
                    <Route path="/moderator" element={<ProtectedRoute requiredRole="moderator"><ModeratorPanel /></ProtectedRoute>} />
                    <Route path="*" element={<NotFound />} />
                  </Routes>
                </Suspense>
              </SidebarStateProvider>
            </OnlinePresenceProvider>
          </AuthProvider>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  );
};

export default App;
