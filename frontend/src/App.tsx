import React, { useState } from 'react';
import { useAccount } from './services/useAccount';
import { TopBar } from './components/TopBar';
import { FloatingNav } from './components/FloatingNav';
import { HeroSection, FeatureSectionId } from './components/HeroSection';
import { AiPlannerSection } from './components/AiPlannerSection';
import { FeaturesOverviewSection } from './components/FeaturesOverviewSection';
import { PricingSection } from './components/PricingSection';
import { ContactSection } from './components/ContactSection';
import { AuthModal, AuthMode } from './components/AuthModal';
import { FullscreenStageModal } from './components/FullscreenStageModal';
import { StageTemplate } from './data/mockData';
import { DEFAULT_EVENT_PLAN, GeneratedEventPlan } from './data/aiPlanner';
import { openOrchestratorInNewTab } from './types/studio';

const OrchestratorStudioApp = React.lazy(() =>
  import('./components/studio/OrchestratorStudioApp').then((m) => ({ default: m.OrchestratorStudioApp }))
);
const ParticipantJoinView = React.lazy(() =>
  import('./components/studio/ParticipantJoinView').then((m) => ({ default: m.ParticipantJoinView }))
);
const DisplayOutputView = React.lazy(() =>
  import('./components/studio/DisplayOutputView').then((m) => ({ default: m.DisplayOutputView }))
);

function planToFullscreenTemplate(plan: GeneratedEventPlan): StageTemplate {
  const themeStyles: Record<
    GeneratedEventPlan['themeId'],
    { bgClass: string; accentHex: string; accentBg: string }
  > = {
    aurora: {
      bgClass: 'from-[#1D1338] via-[#2C184A] to-[#411E3D]',
      accentHex: '#FDBA74',
      accentBg: 'bg-orange-400/20 text-amber-100 border-orange-300/35',
    },
    sky: {
      bgClass: 'from-[#241333] via-[#3B1839] to-[#4A2226]',
      accentHex: '#FB923C',
      accentBg: 'bg-amber-400/20 text-amber-100 border-amber-300/35',
    },
    orchid: {
      bgClass: 'from-[#1F143B] via-[#341A54] to-[#492059]',
      accentHex: '#F9A8D4',
      accentBg: 'bg-rose-400/20 text-rose-100 border-rose-300/35',
    },
  };

  const style = themeStyles[plan.themeId];
  const lastStage = plan.stages[plan.stages.length - 1];

  return {
    id: plan.id,
    name: plan.themeName,
    category: '企业盛典',
    aspect: '16:9',
    tagline: plan.vibeNote,
    bgClass: style.bgClass,
    accentHex: style.accentHex,
    accentBg: style.accentBg,
    badgeText: plan.scaleLabel,
    prizeTitle: lastStage ? `${lastStage.name} · ${lastStage.prize}` : plan.title,
    prizeSub: plan.danmakuStrategy,
  };
}

export function App() {
  const searchParams =
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const isStudioMode = searchParams?.get('mode') === 'studio';
  const joinProjectId = searchParams?.get('join')?.trim() || null;
  const displayProjectId = searchParams?.get('display')?.trim() || null;
  const displayScreenId = searchParams?.get('screen')?.trim() || null;

  const [activePlan, setActivePlan] = useState<GeneratedEventPlan>(DEFAULT_EVENT_PLAN);
  const [aiRequest, setAiRequest] = useState<{ prompt: string; nonce: number } | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<AuthMode>('login');
  const account = useAccount(!displayProjectId && !joinProjectId && !isStudioMode);
  const [fullscreenTemplate, setFullscreenTemplate] = useState<StageTemplate | null>(null);

  if (displayProjectId || joinProjectId || isStudioMode) {
    return (
      <React.Suspense fallback={<div className="grid min-h-screen place-items-center bg-[#1B1136] text-white">正在加载现场…</div>}>
        {displayProjectId ? <DisplayOutputView projectId={displayProjectId} initialScreenId={displayScreenId} />
          : joinProjectId ? <ParticipantJoinView key={joinProjectId} projectId={joinProjectId} />
          : <OrchestratorStudioApp />}
      </React.Suspense>
    );
  }

  const handleOpenOrchestrator = (planToLoad?: GeneratedEventPlan) => {
    openOrchestratorInNewTab(planToLoad ?? (activePlan.fromAi ? activePlan : undefined));
  };

  const openAuth = (mode: AuthMode) => {
    setAuthMode(mode);
    setAuthOpen(true);
  };

  const handleSelectScenario = (prompt: string) => {
    setAiRequest({ prompt, nonce: Date.now() });
    document.getElementById('ai-planner')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSelectFeature = (sectionId: FeatureSectionId) => {
    document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="relative min-h-screen overflow-x-hidden text-purple-50">
      {/* Persistent Dreamy Twilight Violet + Warm Ember Spark Backdrops */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="animate-float-slow absolute -top-28 left-1/4 h-[520px] w-[640px] rounded-full bg-orange-400/16 blur-[145px]" />
        <div
          className="animate-float-slow absolute top-1/3 -right-24 h-[560px] w-[600px] rounded-full bg-fuchsia-500/18 blur-[155px]"
          style={{ animationDelay: '-3s' }}
        />
        <div
          className="animate-float-slow absolute bottom-0 left-1/3 h-[500px] w-[660px] rounded-full bg-violet-500/22 blur-[145px]"
          style={{ animationDelay: '-6s' }}
        />
      </div>

      {/* Always-Visible Top Bar */}
      <TopBar
        currentUser={account.user}
        onOpenLogin={() => openAuth('login')}
        onOpenRegister={() => openAuth('register')}
        onOpenOrchestrator={() => handleOpenOrchestrator()}
        onLogout={account.signOut}
      />

      {account.error && <button onClick={account.refresh} role="alert" className="fixed top-24 right-5 z-50 rounded-lg bg-rose-950 p-3 text-sm">
        {account.error} · 重试
      </button>}

      {/* Left Artistic Editorial Chapter Rail (01 - 05) */}
      <FloatingNav />

      {/* Full-Width Content Stopping Cleanly Beside Left Nav */}
      <div className="lg:pl-56 xl:pl-64">
        <main>
          <HeroSection
            onSelectScenario={handleSelectScenario}
            onSelectFeature={handleSelectFeature}
          />
          <AiPlannerSection
            externalRequest={aiRequest}
            onImportPlan={(plan) => setActivePlan(plan)}
            onOpenInOrchestrator={(plan) => {
              setActivePlan(plan);
              handleOpenOrchestrator(plan);
            }}
            onPreviewImportedStage={(plan) =>
              setFullscreenTemplate(planToFullscreenTemplate(plan))
            }
          />
          <FeaturesOverviewSection
            activePlan={activePlan}
            onOpenOrchestrator={() => handleOpenOrchestrator()}
            onPreviewTemplate={(tpl) => setFullscreenTemplate(tpl)}
          />
          <PricingSection onOpenRegister={() => openAuth('register')} />
          <ContactSection />
        </main>
      </div>

      <FullscreenStageModal
        template={fullscreenTemplate}
        companyName={activePlan.title}
        onClose={() => setFullscreenTemplate(null)}
      />

      <AuthModal
        open={authOpen}
        initialMode={authMode}
        onClose={() => setAuthOpen(false)}
        onSuccess={(user) => { account.accept(user); setAuthOpen(false); }}
      />
    </div>
  );
}

export default App;
