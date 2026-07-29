'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Logo } from '../components/Logo';

export default function LandingContent({ appUrl }: { appUrl: string }) {
  const t = useTranslations('Public');
  const [menuOpen, setMenuOpen] = useState(false);
  const loginUrl = `${appUrl}/login`;
  const registerUrl = `${appUrl}/register`;

  return (
    <div className="bg-[#F7F8FF] text-[#0B1020] font-sans antialiased min-h-screen">
      {/* Dynamic Nav Bar */}
      <header className="sticky top-0 z-50 bg-[#F7F8FF]/80 backdrop-blur-md border-b border-[#E1E5F5]">
        <div className="max-w-[1140px] mx-auto px-6 h-16 flex items-center justify-between gap-[30px]">
          <Link href="#">
            <Logo />
          </Link>

          <nav className="hidden md:flex gap-[26px]">
            <a href="#funkcje" className="text-[14.5px] text-[#5B6180] font-semibold hover:text-[#0B1020] transition-colors">{t('nav.features')}</a>
            <a href="#platformy" className="text-[14.5px] text-[#5B6180] font-semibold hover:text-[#0B1020] transition-colors">{t('nav.platforms')}</a>
            <a href="#jak" className="text-[14.5px] text-[#5B6180] font-semibold hover:text-[#0B1020] transition-colors">{t('nav.howItWorks')}</a>
            <a href="#cennik" className="text-[14.5px] text-[#5B6180] font-semibold hover:text-[#0B1020] transition-colors">{t('nav.pricing')}</a>
          </nav>

          <div className="hidden md:flex items-center gap-3">
            <Link href={loginUrl} className="text-[14.5px] font-semibold text-[#5B6180] hover:text-[#0B1020] transition-colors">
              {t('nav.login')}
            </Link>
            <Link href={registerUrl} className="inline-flex items-center gap-2 font-semibold text-[14.5px] text-white bg-gradient-to-r from-[#A855F7] to-[#EC4899] hover:brightness-105 rounded-[9px] px-[18px] py-[11px] shadow-[0_4px_16px_rgba(168,85,247,0.28)] transition-all hover:-translate-y-[1px]">
              {t('nav.tryFree')}
            </Link>
          </div>

          <button
            onClick={() => setMenuOpen(!menuOpen)}
            className="md:hidden w-10 h-10 rounded-[9px] border border-[#E1E5F5] bg-white grid place-items-center"
            aria-label={t('nav.menu')}
          >
            <svg className="w-5 h-5 stroke-[#0B1020]" viewBox="0 0 24 24" fill="none" strokeWidth="2"><path d="M4 6h16M4 12h16M4 18h16"/></svg>
          </button>
        </div>
      </header>

      {/* Mobile Menu */}
      {menuOpen && (
        <div className="fixed inset-x-0 top-16 bottom-0 bg-[#F7F8FF] z-40 p-6 flex flex-col gap-2 md:hidden">
          <a href="#funkcje" onClick={() => setMenuOpen(false)} className="py-3.5 border-b border-[#EEF1FA] text-[17px] font-semibold">{t('nav.features')}</a>
          <a href="#platformy" onClick={() => setMenuOpen(false)} className="py-3.5 border-b border-[#EEF1FA] text-[17px] font-semibold">{t('nav.platforms')}</a>
          <a href="#jak" onClick={() => setMenuOpen(false)} className="py-3.5 border-b border-[#EEF1FA] text-[17px] font-semibold">{t('nav.howItWorks')}</a>
          <a href="#cennik" onClick={() => setMenuOpen(false)} className="py-3.5 border-b border-[#EEF1FA] text-[17px] font-semibold">{t('nav.pricing')}</a>
          <Link href={loginUrl} className="mt-4 inline-flex justify-center items-center font-semibold text-sm text-[#0B1020] bg-white border border-[#E1E5F5] rounded-[9px] py-3.5 hover:bg-[#F2F4FA]">
            {t('nav.login')}
          </Link>
          <Link href={registerUrl} className="inline-flex justify-center items-center font-semibold text-sm text-white bg-gradient-to-r from-[#A855F7] to-[#EC4899] rounded-[9px] py-3.5 shadow-sm">
            {t('nav.tryFree')}
          </Link>
        </div>
      )}

      {/* Hero Section */}
      <section className="py-[78px] md:py-20 overflow-hidden">
        <div className="max-w-[1140px] mx-auto px-6 grid md:grid-cols-[1.05fr_.95fr] gap-[54px] items-center">
          <div>
            <span className="inline-flex items-center gap-2 text-[13px] font-bold text-[#6D28D9] bg-gradient-to-r from-[rgba(56,130,246,0.12)] to-[rgba(236,72,153,0.12)] px-3 py-1.5 rounded-full mb-6">
              <span className="w-1.5 h-1.5 rounded-full bg-gradient-to-r from-[#3882F6] to-[#EC4899] animate-ping"></span>
              {t('hero.badge')}
            </span>
            <h1 className="font-display font-bold text-[38px] md:text-[53px] leading-[1.04] tracking-[-.035em] text-[#0B1020]">
              {t('hero.titleLine1')}<br />
              <span className="bg-gradient-to-r from-[#2D8CFF] via-[#7C3AED] to-[#EC4899] bg-clip-text text-transparent relative">{t('hero.titleLine2')}</span><br />
              {t('hero.titleLine3')}
            </h1>
            <p className="text-[17px] md:text-[18.5px] text-[#5B6180] mt-6 max-w-[480px] leading-[1.55]">
              {t('hero.subtitle')}
            </p>
            <div className="flex flex-wrap gap-[13px] mt-[30px]">
              <Link href={registerUrl} className="inline-flex items-center gap-2 font-semibold text-[15.5px] text-white bg-gradient-to-r from-[#A855F7] to-[#EC4899] hover:brightness-105 rounded-[9px] px-[22px] py-[13px] shadow-[0_4px_16px_rgba(168,85,247,0.28)] transition-all hover:-translate-y-[1px]">
                {t('cta.startFree')}
                <svg className="w-4 h-4 stroke-current" viewBox="0 0 24 24" fill="none" strokeWidth="2"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
              </Link>
              <a href="#jak" className="inline-flex items-center gap-2 font-semibold text-[15.5px] text-[#0B1020] bg-white border border-[#E1E5F5] hover:bg-[#F2F4FA] rounded-[9px] px-[22px] py-[13px] transition-all">
                <svg className="w-4 h-4 stroke-current" viewBox="0 0 24 24" fill="none" strokeWidth="2"><circle cx="12" cy="12" r="9"/><path d="m10 8 6 4-6 4z" fill="currentColor"/></svg>
                {t('cta.seeHow')}
              </a>
            </div>
            <div className="flex items-center gap-2.5 mt-[26px] text-[13.5px] text-[#8A90B5]">
              <div className="flex -space-x-2">
                <span className="w-[26px] h-[26px] rounded-full border-2 border-[#F7F8FF] bg-[#E5793A] text-white text-[10px] font-bold grid place-items-center">A</span>
                <span className="w-[26px] h-[26px] rounded-full border-2 border-[#F7F8FF] bg-[#7A53E8] text-white text-[10px] font-bold grid place-items-center">P</span>
                <span className="w-[26px] h-[26px] rounded-full border-2 border-[#F7F8FF] bg-[#2DA5A0] text-white text-[10px] font-bold grid place-items-center">B</span>
                <span className="w-[26px] h-[26px] rounded-full border-2 border-[#F7F8FF] bg-[#7C3AED] text-white text-[10px] font-bold grid place-items-center">M</span>
              </div>
              {t('hero.socialProof')}
            </div>
          </div>

          {/* Interactive Core Fan Visual */}
          <div className="relative h-[430px] w-full max-w-[420px] mx-auto md:mr-0">
            {/* SVG Connecting Paths */}
            <svg className="absolute inset-0 z-0 w-full h-full pointer-events-none" viewBox="0 0 400 430" preserveAspectRatio="none">
              <path d="M200 150 C 200 220, 70 200, 60 268" fill="none" stroke="#E1E5F5" strokeWidth="1.5"/>
              <path d="M200 150 C 200 240, 90 300, 95 348" fill="none" stroke="#E1E5F5" strokeWidth="1.5"/>
              <path d="M200 150 C 200 220, 330 200, 305 268" fill="none" stroke="#E1E5F5" strokeWidth="1.5"/>
              <path d="M200 150 C 200 240, 310 300, 300 348" fill="none" stroke="#E1E5F5" strokeWidth="1.5"/>
            </svg>

            {/* Base Content Card */}
            <div className="absolute left-1/2 top-[34px] -translate-x-1/2 w-[206px] z-10 bg-white border border-[#E1E5F5] rounded-[16px] shadow-pop overflow-hidden">
              <span className="absolute top-[10px] left-[10px] text-[10.5px] font-bold bg-[#0B1020] text-white px-2 py-0.5 rounded-full">
                {t('visual.baseMaterial')}
              </span>
              <div className="aspect-[16/10] bg-gradient-to-br from-[#EEF0FB] to-[#F6EEF6] grid place-items-center text-[#7C3AED]">
                <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="12" cy="12" r="10"/><path d="m10 8 6 4-6 4z" fill="currentColor"/></svg>
              </div>
              <div className="p-3">
                <div className="font-bold text-[13px] leading-tight">{t('visual.cardTitle')}</div>
                <div className="text-[11px] text-[#8A90B5] mt-[3px] font-mono">{t('visual.cardMeta')}</div>
              </div>
            </div>

            {/* Platform Chips */}
            <div className="absolute z-20 bg-white border border-[#E1E5F5] rounded-[12px] shadow p-[9px_12px] flex items-center gap-[9px] left-[-6px] top-[250px] animate-[rise_.6s_both_.05s]">
              <span className="w-7 h-7 rounded-[8px] bg-[#1877F2] grid place-items-center flex-none">
                <svg className="w-4 h-4 fill-white" viewBox="0 0 24 24"><path d="M14 4h-2c-2 0-3 1-3 3v2H7v3h2v8h3v-8h2.5l.5-3H12V7c0-.6.4-1 1-1h1Z"/></svg>
              </span>
              <div className="leading-tight">
                <div className="text-[12.5px] font-bold">Facebook</div>
                <div className="text-[10.5px] text-[#16A34A] font-semibold">{t('visual.statusPublished')}</div>
              </div>
            </div>

            <div className="absolute z-20 bg-white border border-[#E1E5F5] rounded-[12px] shadow p-[9px_12px] flex items-center gap-[9px] left-[18px] top-[330px] animate-[rise_.6s_both_.15s]">
              <span className="w-7 h-7 rounded-[8px] bg-gradient-to-br from-[#F58529] via-[#DD2A7B] to-[#8134AF] grid place-items-center flex-none">
                <svg className="w-4 h-4 fill-white" viewBox="0 0 24 24"><path d="M12 2.2c3.2 0 3.6 0 4.9.1 1.2.1 1.8.3 2.2.4.6.2 1 .5 1.4.9.4.4.7.8.9 1.4.2.4.4 1 .4 2.2.1 1.3.1 1.7.1 4.8s0 3.6-.1 4.9c-.1 1.2-.3 1.8-.4 2.2-.2.6-.5 1-.9 1.4-.4.4-.8.7-1.4.9-.4.2-1 .4-2.2.4-1.3.1-1.7.1-4.9.1s-3.6 0-4.9-.1c-1.2-.1-1.8-.3-2.2-.4-.6-.2-1-.5-1.4-.9-.4-.4-.7-.8-.9-1.4-.2-.4-.4-1-.4-2.2C2.2 15.6 2.2 15.2 2.2 12s0-3.6.1-4.9c.1-1.2.3-1.8.4-2.2.2-.6.5-1 .9-1.4.4-.4.8-.7 1.4-.9.4-.2 1-.4 2.2-.4 1.3-.1 1.7-.1 4.8-.1Z"/></svg>
              </span>
              <div className="leading-tight">
                <div className="text-[12.5px] font-bold">Instagram</div>
                <div className="text-[10.5px] text-[#16A34A] font-semibold">{t('visual.statusReels')}</div>
              </div>
            </div>

            <div className="absolute z-20 bg-white border border-[#E1E5F5] rounded-[12px] shadow p-[9px_12px] flex items-center gap-[9px] right-[18px] top-[250px] animate-[rise_.6s_both_.25s]">
              <span className="w-7 h-7 rounded-[8px] bg-[#0B1020] grid place-items-center flex-none">
                <svg className="w-4 h-4 fill-white" viewBox="0 0 24 24"><path d="M16.6 5.8a4.3 4.3 0 0 1-2.6-3.8h-3v13.4a2.5 2.5 0 1 1-2.5-2.5c.2 0 .5 0 .7.1V7a5.6 5.6 0 1 0 4.8 5.5V8.6a7.3 7.3 0 0 0 4.2 1.3V6.7a4.3 4.3 0 0 1-1.6-.9Z"/></svg>
              </span>
              <div className="leading-tight">
                <div className="text-[12.5px] font-bold">TikTok</div>
                <div className="text-[10.5px] text-[#7C3AED] font-semibold">{t('visual.statusQueued')}</div>
              </div>
            </div>

            <div className="absolute z-20 bg-white border border-[#E1E5F5] rounded-[12px] shadow p-[9px_12px] flex items-center gap-[9px] right-[-6px] top-[330px] animate-[rise_.6s_both_.35s]">
              <span className="w-7 h-7 rounded-[8px] bg-[#FF0033] grid place-items-center flex-none">
                <svg className="w-4 h-4 fill-white" viewBox="0 0 24 24"><path d="M9 8v8l7-4z"/></svg>
              </span>
              <div className="leading-tight">
                <div className="text-[12.5px] font-bold">YouTube</div>
                <div className="text-[10.5px] text-[#7C3AED] font-semibold">{t('visual.statusShort')}</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Platform Logo Strip */}
      <div className="bg-white border-y border-[#E1E5F5]" id="platformy">
        <div className="max-w-[1140px] mx-auto px-6 py-6 flex flex-wrap justify-center items-center gap-[34px]">
          <span className="text-[13px] text-[#8A90B5] font-semibold uppercase tracking-wider">{t('logoStrip.publishOn')}</span>
          <span className="inline-flex items-center gap-2 font-bold text-sm text-[#5B6180]">
            <span className="w-6 h-6 rounded-[7px] bg-[#1877F2] grid place-items-center text-white font-bold text-xs"><svg className="w-3.5 h-3.5 fill-white" viewBox="0 0 24 24"><path d="M14 4h-2c-2 0-3 1-3 3v2H7v3h2v8h3v-8h2.5l.5-3H12V7c0-.6.4-1 1-1h1Z"/></svg></span>
            Facebook
          </span>
          <span className="inline-flex items-center gap-2 font-bold text-sm text-[#5B6180]">
            <span className="w-6 h-6 rounded-[7px] bg-gradient-to-br from-[#F58529] via-[#DD2A7B] to-[#8134AF] grid place-items-center text-white"><svg className="w-3.5 h-3.5 fill-white" viewBox="0 0 24 24"><path d="M12 2.2c3.2 0 3.6 0 4.9.1 1.2.1 1.8.3 2.2.4.6.2 1 .5 1.4.9.4.4.7.8.9 1.4.2.4.4 1 .4 2.2.1 1.3.1 1.7.1 4.8s0 3.6-.1 4.9c-.1 1.2-.3 1.8-.4 2.2-.2.6-.5 1-.9 1.4-.4.4-.8.7-1.4.9-.4.2-1 .4-2.2.4-1.3.1-1.7.1-4.9.1s-3.6 0-4.9-.1c-1.2-.1-1.8-.3-2.2-.4-.6-.2-1-.5-1.4-.9-.4-.4-.7-.8-.9-1.4-.2-.4-.4-1-.4-2.2C2.2 15.6 2.2 15.2 2.2 12s0-3.6.1-4.9c.1-1.2.3-1.8.4-2.2.2-.6.5-1 .9-1.4.4-.4.8-.7 1.4-.9.4-.2 1-.4 2.2-.4 1.3-.1 1.7-.1 4.8-.1Z"/></svg></span>
            Instagram
          </span>
          <span className="inline-flex items-center gap-2 font-bold text-sm text-[#5B6180]">
            <span className="w-6 h-6 rounded-[7px] bg-[#0B1020] grid place-items-center text-white"><svg className="w-3.5 h-3.5 fill-white" viewBox="0 0 24 24"><path d="M16.6 5.8a4.3 4.3 0 0 1-2.6-3.8h-3v13.4a2.5 2.5 0 1 1-2.5-2.5c.2 0 .5 0 .7.1V7a5.6 5.6 0 1 0 4.8 5.5V8.6a7.3 7.3 0 0 0 4.2 1.3V6.7a4.3 4.3 0 0 1-1.6-.9Z"/></svg></span>
            TikTok
          </span>
          <span className="inline-flex items-center gap-2 font-bold text-sm text-[#5B6180]">
            <span className="w-6 h-6 rounded-[7px] bg-[#FF0033] grid place-items-center text-white"><svg className="w-3.5 h-3.5 fill-white" viewBox="0 0 24 24"><path d="M9 8v8l7-4z"/></svg></span>
            YouTube
          </span>
        </div>
      </div>

      {/* Features Grid */}
      <section className="py-[88px]" id="funkcje">
        <div className="max-w-[1140px] mx-auto px-6">
          <div className="max-w-[600px] mb-[46px]">
            <span className="font-mono text-[12.5px] font-semibold text-[#7C3AED] uppercase tracking-widest">{t('features.eyebrow')}</span>
            <h2 className="font-display font-bold text-[36px] tracking-[-.03em] mt-3">{t('features.title')}</h2>
            <p className="text-[17px] text-[#5B6180] mt-3.5">{t('features.subtitle')}</p>
          </div>

          <div className="grid md:grid-cols-3 gap-[18px]">
            <div className="bg-white border border-[#E1E5F5] hover:border-[#E1E5F5] rounded-[16px] p-6 shadow-sm hover:shadow transition-all hover:-translate-y-0.5">
              <div className="w-[42px] h-[42px] rounded-[11px] bg-gradient-to-br from-[#3882F6] to-[#A855F7] text-white grid place-items-center mb-4">
                <svg className="w-[21px] h-[21px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path d="M4 5h16M4 12h10M4 19h7"/><circle cx="18" cy="16" r="3"/></svg>
              </div>
              <h3 className="font-bold text-[17px] tracking-tight">{t('features.multiPlatform.title')}</h3>
              <p className="text-sm text-[#5B6180] mt-2 leading-relaxed">{t('features.multiPlatform.desc')}</p>
              <span className="inline-block mt-3 text-[11.5px] font-bold font-mono text-[#6D28D9] bg-[#F8F4FF] px-2 py-0.5 rounded-full">{t('features.multiPlatform.tag')}</span>
            </div>

            <div className="bg-white border border-[#E1E5F5] hover:border-[#E1E5F5] rounded-[16px] p-6 shadow-sm hover:shadow transition-all hover:-translate-y-0.5">
              <div className="w-[42px] h-[42px] rounded-[11px] bg-gradient-to-br from-[#3882F6] to-[#A855F7] text-white grid place-items-center mb-4">
                <svg className="w-[21px] h-[21px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><rect x="3" y="4" width="18" height="17" rx="2.5"/><path d="M3 9h18M8 2v4M16 2v4"/></svg>
              </div>
              <h3 className="font-bold text-[17px] tracking-tight">{t('features.calendar.title')}</h3>
              <p className="text-sm text-[#5B6180] mt-2 leading-relaxed">{t('features.calendar.desc')}</p>
              <span className="inline-block mt-3 text-[11.5px] font-bold font-mono text-[#6D28D9] bg-[#F8F4FF] px-2 py-0.5 rounded-full">{t('features.calendar.tag')}</span>
            </div>

            <div className="bg-white border border-[#E1E5F5] hover:border-[#E1E5F5] rounded-[16px] p-6 shadow-sm hover:shadow transition-all hover:-translate-y-0.5">
              <div className="w-[42px] h-[42px] rounded-[11px] bg-gradient-to-br from-[#3882F6] to-[#A855F7] text-white grid place-items-center mb-4">
                <svg className="w-[21px] h-[21px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path d="M17 1l4 4-4 4"/><path d="M3 11V9a4 4 0 0 1 4-4h14M7 23l-4-4 4-4"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>
              </div>
              <h3 className="font-bold text-[17px] tracking-tight">{t('features.evergreen.title')}</h3>
              <p className="text-sm text-[#5B6180] mt-2 leading-relaxed">{t('features.evergreen.desc')}</p>
              <span className="inline-block mt-3 text-[11.5px] font-bold font-mono text-[#6D28D9] bg-[#F8F4FF] px-2 py-0.5 rounded-full">{t('features.evergreen.tag')}</span>
            </div>

            <div className="bg-white border border-[#E1E5F5] hover:border-[#E1E5F5] rounded-[16px] p-6 shadow-sm hover:shadow transition-all hover:-translate-y-0.5">
              <div className="w-[42px] h-[42px] rounded-[11px] bg-gradient-to-br from-[#3882F6] to-[#A855F7] text-white grid place-items-center mb-4">
                <svg className="w-[21px] h-[21px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path d="M21 11.5a8.38 8.38 0 0 1-9 8.3 8.5 8.5 0 0 1-3.9-.9L3 20l1.1-3.1A8.38 8.38 0 0 1 12 3a8.5 8.5 0 0 1 9 8.5Z"/></svg>
              </div>
              <h3 className="font-bold text-[17px] tracking-tight">{t('features.inbox.title')}</h3>
              <p className="text-sm text-[#5B6180] mt-2 leading-relaxed">{t('features.inbox.desc')}</p>
              <span className="inline-block mt-3 text-[11.5px] font-bold font-mono text-[#6D28D9] bg-[#F8F4FF] px-2 py-0.5 rounded-full">{t('features.inbox.tag')}</span>
            </div>

            <div className="bg-white border border-[#E1E5F5] hover:border-[#E1E5F5] rounded-[16px] p-6 shadow-sm hover:shadow transition-all hover:-translate-y-0.5">
              <div className="w-[42px] h-[42px] rounded-[11px] bg-gradient-to-br from-[#3882F6] to-[#A855F7] text-white grid place-items-center mb-4">
                <svg className="w-[21px] h-[21px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path d="m12 3 1.9 5.8L20 10l-5.8 1.9L12 18l-1.9-6.1L4 10l6.1-1.2L12 3Z"/></svg>
              </div>
              <h3 className="font-bold text-[17px] tracking-tight">{t('features.ai.title')}</h3>
              <p className="text-sm text-[#5B6180] mt-2 leading-relaxed">{t('features.ai.desc')}</p>
              <span className="inline-block mt-3 text-[11.5px] font-bold font-mono text-[#6D28D9] bg-[#F8F4FF] px-2 py-0.5 rounded-full">{t('features.ai.tag')}</span>
            </div>

            <div className="bg-white border border-[#E1E5F5] hover:border-[#E1E5F5] rounded-[16px] p-6 shadow-sm hover:shadow transition-all hover:-translate-y-0.5">
              <div className="w-[42px] h-[42px] rounded-[11px] bg-gradient-to-br from-[#3882F6] to-[#A855F7] text-white grid place-items-center mb-4">
                <svg className="w-[21px] h-[21px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path d="M3 3v18h18"/><path d="m7 14 3-4 3 3 5-7"/></svg>
              </div>
              <h3 className="font-bold text-[17px] tracking-tight">{t('features.competitors.title')}</h3>
              <p className="text-sm text-[#5B6180] mt-2 leading-relaxed">{t('features.competitors.desc')}</p>
              <span className="inline-block mt-3 text-[11.5px] font-bold font-mono text-[#6D28D9] bg-[#F8F4FF] px-2 py-0.5 rounded-full">{t('features.competitors.tag')}</span>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="py-[88px] bg-white border-y border-[#E1E5F5]" id="jak">
        <div className="max-w-[1140px] mx-auto px-6">
          <div className="max-w-[600px] mx-auto text-center mb-[46px]">
            <span className="font-mono text-[12.5px] font-semibold text-[#7C3AED] uppercase tracking-widest">{t('howItWorks.eyebrow')}</span>
            <h2 className="font-display font-bold text-[36px] tracking-[-.03em] mt-3">{t('howItWorks.title')}</h2>
          </div>

          <div className="grid md:grid-cols-3 gap-0 relative">
            <div className="px-6 relative border-r border-[#E1E5F5] last:border-none">
              <div className="font-display font-bold text-[15px] text-white bg-[#0B1020] w-[34px] h-[34px] rounded-[10px] grid place-items-center mb-[18px]">1</div>
              <h3 className="font-bold text-lg tracking-tight">{t('howItWorks.step1.title')}</h3>
              <p className="text-sm text-[#5B6180] mt-2 leading-relaxed">{t('howItWorks.step1.desc')}</p>
            </div>

            <div className="px-6 relative border-r border-[#E1E5F5] last:border-none">
              <div className="font-display font-bold text-[15px] text-white bg-[#0B1020] w-[34px] h-[34px] rounded-[10px] grid place-items-center mb-[18px]">2</div>
              <h3 className="font-bold text-lg tracking-tight">{t('howItWorks.step2.title')}</h3>
              <p className="text-sm text-[#5B6180] mt-2 leading-relaxed">{t('howItWorks.step2.desc')}</p>
            </div>

            <div className="px-6 relative last:border-none">
              <div className="font-display font-bold text-[15px] text-white bg-[#0B1020] w-[34px] h-[34px] rounded-[10px] grid place-items-center mb-[18px]">3</div>
              <h3 className="font-bold text-lg tracking-tight">{t('howItWorks.step3.title')}</h3>
              <p className="text-sm text-[#5B6180] mt-2 leading-relaxed">{t('howItWorks.step3.desc')}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Analytics highlight */}
      <section className="py-[88px]">
        <div className="max-w-[1140px] mx-auto px-6 grid md:grid-cols-2 gap-[54px] items-center">
          <div>
            <span className="font-mono text-[12.5px] font-semibold text-[#7C3AED] uppercase tracking-widest">{t('analytics.eyebrow')}</span>
            <h2 className="font-display font-bold text-[32px] leading-[1.12] tracking-[-.03em] mt-3">{t('analytics.title')}</h2>
            <p className="text-[16px] text-[#5B6180] mt-4">{t('analytics.subtitle')}</p>
            <ul className="mt-[22px] flex flex-col gap-[13px]">
              <li className="flex gap-[11px] items-start text-[15px]">
                <span className="w-[22px] h-[22px] rounded-[7px] bg-[#DCFCE7] text-[#16A34A] grid place-items-center flex-none mt-0.5">
                  <svg className="w-3.5 h-3.5 stroke-current fill-none" strokeWidth="3" viewBox="0 0 24 24"><path d="m5 13 4 4L19 7"/></svg>
                </span>
                {t('analytics.feature1')}
              </li>
              <li className="flex gap-[11px] items-start text-[15px]">
                <span className="w-[22px] h-[22px] rounded-[7px] bg-[#DCFCE7] text-[#16A34A] grid place-items-center flex-none mt-0.5">
                  <svg className="w-3.5 h-3.5 stroke-current fill-none" strokeWidth="3" viewBox="0 0 24 24"><path d="m5 13 4 4L19 7"/></svg>
                </span>
                {t('analytics.feature2')}
              </li>
              <li className="flex gap-[11px] items-start text-[15px]">
                <span className="w-[22px] h-[22px] rounded-[7px] bg-[#DCFCE7] text-[#16A34A] grid place-items-center flex-none mt-0.5">
                  <svg className="w-3.5 h-3.5 stroke-current fill-none" strokeWidth="3" viewBox="0 0 24 24"><path d="m5 13 4 4L19 7"/></svg>
                </span>
                {t('analytics.feature3')}
              </li>
              <li className="flex gap-[11px] items-start text-[15px]">
                <span className="w-[22px] h-[22px] rounded-[7px] bg-[#DCFCE7] text-[#16A34A] grid place-items-center flex-none mt-0.5">
                  <svg className="w-3.5 h-3.5 stroke-current fill-none" strokeWidth="3" viewBox="0 0 24 24"><path d="m5 13 4 4L19 7"/></svg>
                </span>
                {t('analytics.feature4')}
              </li>
            </ul>
          </div>

          <div className="bg-white border border-[#E1E5F5] rounded-[20px] shadow-pop overflow-hidden max-w-[420px] mx-auto md:mr-0 w-full">
            <div className="flex items-center gap-[10px] p-[16px_20px] border-b border-[#EEF1FA]">
              <span className="font-semibold text-sm">{t('analytics.demoTitle')}</span>
              <span className="ml-auto text-[11.5px] font-bold text-[#6D28D9] bg-[#F1E9FE] px-[9px] py-[3px] rounded-full">{t('analytics.demoRange')}</span>
            </div>
            <div className="p-5 space-y-4">
              <div className="flex items-center gap-[12px] py-1 border-b border-[#EEF1FA] last:border-none">
                <span className="font-display font-bold text-[#7C3AED] w-[18px]">1</span>
                <span className="w-[30px] h-[30px] rounded-[8px] bg-[#7C3AED] text-white text-[12px] font-bold grid place-items-center">A</span>
                <span className="font-bold text-[13.5px] flex-1">Aktualności.be<small className="block font-normal text-[#8A90B5] text-[11px] font-mono">@aktualnosci.be · {t('analytics.you')}</small></span>
                <span className="text-[12px] font-bold text-[#16A34A] font-mono">▲ 3,8%</span>
              </div>
              <div className="flex items-center gap-[12px] py-1 border-b border-[#EEF1FA] last:border-none">
                <span className="font-display font-bold text-[#8A90B5] w-[18px]">2</span>
                <span className="w-[30px] h-[30px] rounded-[8px] bg-[#E5793A] text-white text-[12px] font-bold grid place-items-center">PB</span>
                <span className="font-bold text-[13.5px] flex-1">Polonia Bruksela<small className="block font-normal text-[#8A90B5] text-[11px] font-mono">@polonia.bxl</small></span>
                <span className="text-[12px] font-bold text-[#16A34A] font-mono">▲ 1,1%</span>
              </div>
              <div className="flex items-center gap-[12px] py-1 border-b border-[#EEF1FA] last:border-none">
                <span className="font-display font-bold text-[#8A90B5] w-[18px]">3</span>
                <span className="w-[30px] h-[30px] rounded-[8px] bg-[#2DA5A0] text-white text-[12px] font-bold grid place-items-center">BE</span>
                <span className="font-bold text-[13.5px] flex-1">Belgia po polsku<small className="block font-normal text-[#8A90B5] text-[11px] font-mono">@belgia.popolsku</small></span>
                <span className="text-[12px] font-bold text-[#16A34A] font-mono">▲ 1,9%</span>
              </div>
              <div className="flex items-center gap-[12px] py-1 border-b border-[#EEF1FA] last:border-none">
                <span className="font-display font-bold text-[#8A90B5] w-[18px]">4</span>
                <span className="w-[30px] h-[30px] rounded-[8px] bg-[#7A53E8] text-white text-[12px] font-bold grid place-items-center">PG</span>
                <span className="font-bold text-[13.5px] flex-1">Polacy w Gandawie<small className="block font-normal text-[#8A90B5] text-[11px] font-mono">@polacy.gent</small></span>
                <span className="text-[12px] font-bold text-[#EF4444] font-mono">▼ 0,4%</span>
              </div>
              <div className="h-[5px] rounded-[3px] bg-[#EEF1FA] overflow-hidden mt-3">
                <div className="h-full bg-[#7C3AED] rounded-[3px]" style={{ width: '78%' }}></div>
              </div>
              <div className="text-[12px] text-[#8A90B5] mt-2 font-mono">
                {t('analytics.demoFootnote')}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section className="py-[88px] bg-white border-t border-[#E1E5F5]" id="cennik">
        <div className="max-w-[1140px] mx-auto px-6">
          <div className="max-w-[600px] mx-auto text-center mb-[46px]">
            <span className="font-mono text-[12.5px] font-semibold text-[#7C3AED] uppercase tracking-widest">{t('pricing.eyebrow')}</span>
            <h2 className="font-display font-bold text-[36px] tracking-[-.03em] mt-3">{t('pricing.title')}</h2>
            <p className="text-[17px] text-[#5B6180] mt-3.5">{t('pricing.subtitle')}</p>
          </div>

          <div className="grid md:grid-cols-3 gap-[18px] items-start">
            <div className="bg-white border border-[#E1E5F5] rounded-[20px] p-7 shadow-sm">
              <div className="font-display font-bold text-[16px] text-[#0B1020]">{t('pricing.starter.name')}</div>
              <div className="text-[13px] text-[#8A90B5] mt-1 min-h-[34px]">{t('pricing.starter.desc')}</div>
              <div className="mt-4 flex items-baseline gap-1">
                <span className="font-display font-bold text-[38px] tracking-[-.03em]">0</span>
                <span className="text-[13.5px] text-[#8A90B5]">{t('pricing.perMonth')}</span>
              </div>
              <Link href={registerUrl} className="w-full justify-center inline-flex items-center gap-2 font-semibold text-xs text-[#0B1020] bg-white border border-[#E1E5F5] hover:bg-[#F2F4FA] rounded-[9px] py-2.5 mt-[18px] transition-colors">
                {t('cta.startFree')}
              </Link>
              <ul className="mt-5 space-y-[11px] text-sm text-[#5B6180]">
                <li className="flex gap-[10px] items-start">
                  <span className="w-[18px] h-[18px] rounded-[6px] bg-[#DCFCE7] text-[#16A34A] grid place-items-center flex-none mt-0.5"><svg className="w-3 h-3 stroke-current fill-none" strokeWidth="3" viewBox="0 0 24 24"><path d="m5 13 4 4L19 7"/></svg></span>
                  {t('pricing.starter.f1')}
                </li>
                <li className="flex gap-[10px] items-start">
                  <span className="w-[18px] h-[18px] rounded-[6px] bg-[#DCFCE7] text-[#16A34A] grid place-items-center flex-none mt-0.5"><svg className="w-3 h-3 stroke-current fill-none" strokeWidth="3" viewBox="0 0 24 24"><path d="m5 13 4 4L19 7"/></svg></span>
                  {t('pricing.starter.f2')}
                </li>
                <li className="flex gap-[10px] items-start">
                  <span className="w-[18px] h-[18px] rounded-[6px] bg-[#DCFCE7] text-[#16A34A] grid place-items-center flex-none mt-0.5"><svg className="w-3 h-3 stroke-current fill-none" strokeWidth="3" viewBox="0 0 24 24"><path d="m5 13 4 4L19 7"/></svg></span>
                  {t('pricing.starter.f3')}
                </li>
                <li className="flex gap-[10px] items-start">
                  <span className="w-[18px] h-[18px] rounded-[6px] bg-[#DCFCE7] text-[#16A34A] grid place-items-center flex-none mt-0.5"><svg className="w-3 h-3 stroke-current fill-none" strokeWidth="3" viewBox="0 0 24 24"><path d="m5 13 4 4L19 7"/></svg></span>
                  {t('pricing.starter.f4')}
                </li>
              </ul>
            </div>

            <div className="bg-white border-2 border-transparent [background:linear-gradient(white,white)_padding-box,linear-gradient(135deg,#A855F7,#EC4899)_border-box] rounded-[20px] p-7 shadow-pop relative md:-translate-y-2">
              <span className="absolute top-[-12px] left-1/2 -translate-x-1/2 text-[11.5px] font-bold bg-gradient-to-r from-[#A855F7] to-[#EC4899] text-white px-3 py-1 rounded-full">
                {t('pricing.popular')}
              </span>
              <div className="font-display font-bold text-[16px] text-[#0B1020]">{t('pricing.pro.name')}</div>
              <div className="text-[13px] text-[#8A90B5] mt-1 min-h-[34px]">{t('pricing.pro.desc')}</div>
              <div className="mt-4 flex items-baseline gap-1">
                <span className="font-display font-bold text-[38px] tracking-[-.03em]">99</span>
                <span className="text-[13.5px] text-[#8A90B5]">{t('pricing.perMonth')}</span>
              </div>
              <Link href={registerUrl} className="w-full justify-center inline-flex items-center gap-2 font-semibold text-xs text-white bg-gradient-to-r from-[#A855F7] to-[#EC4899] hover:brightness-105 rounded-[9px] py-2.5 mt-[18px] shadow-sm transition-colors">
                {t('pricing.pro.cta')}
              </Link>
              <ul className="mt-5 space-y-[11px] text-sm text-[#5B6180]">
                <li className="flex gap-[10px] items-start">
                  <span className="w-[18px] h-[18px] rounded-[6px] bg-[#DCFCE7] text-[#16A34A] grid place-items-center flex-none mt-0.5"><svg className="w-3 h-3 stroke-current fill-none" strokeWidth="3" viewBox="0 0 24 24"><path d="m5 13 4 4L19 7"/></svg></span>
                  {t('pricing.pro.f1')}
                </li>
                <li className="flex gap-[10px] items-start">
                  <span className="w-[18px] h-[18px] rounded-[6px] bg-[#DCFCE7] text-[#16A34A] grid place-items-center flex-none mt-0.5"><svg className="w-3 h-3 stroke-current fill-none" strokeWidth="3" viewBox="0 0 24 24"><path d="m5 13 4 4L19 7"/></svg></span>
                  {t('pricing.pro.f2')}
                </li>
                <li className="flex gap-[10px] items-start">
                  <span className="w-[18px] h-[18px] rounded-[6px] bg-[#DCFCE7] text-[#16A34A] grid place-items-center flex-none mt-0.5"><svg className="w-3 h-3 stroke-current fill-none" strokeWidth="3" viewBox="0 0 24 24"><path d="m5 13 4 4L19 7"/></svg></span>
                  {t('pricing.pro.f3')}
                </li>
                <li className="flex gap-[10px] items-start">
                  <span className="w-[18px] h-[18px] rounded-[6px] bg-[#DCFCE7] text-[#16A34A] grid place-items-center flex-none mt-0.5"><svg className="w-3 h-3 stroke-current fill-none" strokeWidth="3" viewBox="0 0 24 24"><path d="m5 13 4 4L19 7"/></svg></span>
                  {t('pricing.pro.f4')}
                </li>
                <li className="flex gap-[10px] items-start">
                  <span className="w-[18px] h-[18px] rounded-[6px] bg-[#DCFCE7] text-[#16A34A] grid place-items-center flex-none mt-0.5"><svg className="w-3 h-3 stroke-current fill-none" strokeWidth="3" viewBox="0 0 24 24"><path d="m5 13 4 4L19 7"/></svg></span>
                  {t('pricing.pro.f5')}
                </li>
              </ul>
            </div>

            <div className="bg-white border border-[#E1E5F5] rounded-[20px] p-7 shadow-sm">
              <div className="font-display font-bold text-[16px] text-[#0B1020]">{t('pricing.agency.name')}</div>
              <div className="text-[13px] text-[#8A90B5] mt-1 min-h-[34px]">{t('pricing.agency.desc')}</div>
              <div className="mt-4 flex items-baseline gap-1">
                <span className="font-display font-bold text-[38px] tracking-[-.03em]">299</span>
                <span className="text-[13.5px] text-[#8A90B5]">{t('pricing.perMonth')}</span>
              </div>
              <Link href={registerUrl} className="w-full justify-center inline-flex items-center gap-2 font-semibold text-xs text-[#0B1020] bg-white border border-[#E1E5F5] hover:bg-[#F2F4FA] rounded-[9px] py-2.5 mt-[18px] transition-colors">
                {t('cta.contactUs')}
              </Link>
              <ul className="mt-5 space-y-[11px] text-sm text-[#5B6180]">
                <li className="flex gap-[10px] items-start">
                  <span className="w-[18px] h-[18px] rounded-[6px] bg-[#DCFCE7] text-[#16A34A] grid place-items-center flex-none mt-0.5"><svg className="w-3 h-3 stroke-current fill-none" strokeWidth="3" viewBox="0 0 24 24"><path d="m5 13 4 4L19 7"/></svg></span>
                  {t('pricing.agency.f1')}
                </li>
                <li className="flex gap-[10px] items-start">
                  <span className="w-[18px] h-[18px] rounded-[6px] bg-[#DCFCE7] text-[#16A34A] grid place-items-center flex-none mt-0.5"><svg className="w-3 h-3 stroke-current fill-none" strokeWidth="3" viewBox="0 0 24 24"><path d="m5 13 4 4L19 7"/></svg></span>
                  {t('pricing.agency.f2')}
                </li>
                <li className="flex gap-[10px] items-start">
                  <span className="w-[18px] h-[18px] rounded-[6px] bg-[#DCFCE7] text-[#16A34A] grid place-items-center flex-none mt-0.5"><svg className="w-3 h-3 stroke-current fill-none" strokeWidth="3" viewBox="0 0 24 24"><path d="m5 13 4 4L19 7"/></svg></span>
                  {t('pricing.agency.f3')}
                </li>
                <li className="flex gap-[10px] items-start">
                  <span className="w-[18px] h-[18px] rounded-[6px] bg-[#DCFCE7] text-[#16A34A] grid place-items-center flex-none mt-0.5"><svg className="w-3 h-3 stroke-current fill-none" strokeWidth="3" viewBox="0 0 24 24"><path d="m5 13 4 4L19 7"/></svg></span>
                  {t('pricing.agency.f4')}
                </li>
                <li className="flex gap-[10px] items-start">
                  <span className="w-[18px] h-[18px] rounded-[6px] bg-[#DCFCE7] text-[#16A34A] grid place-items-center flex-none mt-0.5"><svg className="w-3 h-3 stroke-current fill-none" strokeWidth="3" viewBox="0 0 24 24"><path d="m5 13 4 4L19 7"/></svg></span>
                  {t('pricing.agency.f5')}
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Final CTA band */}
      <section className="py-[88px] px-6">
        <div className="max-w-[1140px] mx-auto bg-[#0B1020] rounded-[20px] p-[54px] text-center relative overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(600px_240px_at_15%_-20%,rgba(56,130,246,0.4),transparent),radial-gradient(600px_240px_at_85%_120%,rgba(236,72,153,0.4),transparent)]"></div>
          <h2 className="font-display font-bold text-[34px] text-white tracking-[-.03em] relative z-10">{t('finalCta.title')}</h2>
          <p className="text-[17px] text-white/70 mt-3.5 relative z-10">{t('finalCta.subtitle')}</p>
          <div className="flex gap-[13px] justify-center mt-7 relative z-10 flex-wrap">
            <Link href={registerUrl} className="inline-flex items-center gap-2 font-semibold text-[15.5px] text-white bg-gradient-to-r from-[#A855F7] to-[#EC4899] hover:brightness-105 rounded-[9px] px-[22px] py-[13px] shadow-[0_4px_20px_rgba(168,85,247,0.4)] transition-all hover:-translate-y-[1px]">
              {t('cta.startFree')}
            </Link>
            <a href="#jak" className="inline-flex items-center gap-2 font-semibold text-[15.5px] text-white bg-transparent border border-white/25 hover:bg-white/8 rounded-[9px] px-[22px] py-[13px] transition-all">
              {t('cta.bookDemo')}
            </a>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#E1E5F5] py-[54px] mt-[88px]">
        <div className="max-w-[1140px] mx-auto px-6">
          <div className="grid md:grid-cols-[1.6fr_1fr_1fr_1fr] gap-[30px]">
            <div>
              <Link href="#">
                <Logo />
              </Link>
              <p className="text-sm text-[#8A90B5] mt-3.5 max-w-[280px]">
                {t('footer.tagline')}
              </p>
            </div>

            <div>
              <h4 className="text-[12px] font-bold text-[#8A90B5] uppercase tracking-wider mb-3.5">{t('footer.productHeading')}</h4>
              <div className="space-y-2 text-sm text-[#5B6180]">
                <a href="#funkcje" className="block hover:text-[#0B1020] transition-colors">{t('nav.features')}</a>
                <a href="#cennik" className="block hover:text-[#0B1020] transition-colors">{t('nav.pricing')}</a>
                <a href="#platformy" className="block hover:text-[#0B1020] transition-colors">{t('nav.platforms')}</a>
                <a href="#" className="block hover:text-[#0B1020] transition-colors">{t('footer.roadmap')}</a>
              </div>
            </div>

            <div>
              <h4 className="text-[12px] font-bold text-[#8A90B5] uppercase tracking-wider mb-3.5">{t('footer.companyHeading')}</h4>
              <div className="space-y-2 text-sm text-[#5B6180]">
                <a href="#" className="block hover:text-[#0B1020] transition-colors">{t('footer.about')}</a>
                <a href="#" className="block hover:text-[#0B1020] transition-colors">{t('footer.contact')}</a>
                <a href="#" className="block hover:text-[#0B1020] transition-colors">{t('footer.blog')}</a>
                <a href="#" className="block hover:text-[#0B1020] transition-colors">{t('footer.careers')}</a>
              </div>
            </div>

            <div>
              <h4 className="text-[12px] font-bold text-[#8A90B5] uppercase tracking-wider mb-3.5">{t('footer.supportHeading')}</h4>
              <div className="space-y-2 text-sm text-[#5B6180]">
                <a href="#" className="block hover:text-[#0B1020] transition-colors">{t('footer.help')}</a>
                <a href="#" className="block hover:text-[#0B1020] transition-colors">{t('footer.status')}</a>
                <a href="#" className="block hover:text-[#0B1020] transition-colors">{t('footer.privacy')}</a>
                <a href="#" className="block hover:text-[#0B1020] transition-colors">{t('footer.terms')}</a>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap justify-between items-center mt-10 pt-6 border-t border-[#EEF1FA] text-[13px] text-[#8A90B5] gap-3">
            <span>{t('footer.copyright')}</span>
            <span className="font-mono">{t('footer.madeIn')}</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
