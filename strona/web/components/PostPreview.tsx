'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

type PostPreviewProps = {
  platform: 'youtube' | 'tiktok' | 'instagram' | 'facebook' | string;
  mediaUrl: string | null;
  mediaType: 'image' | 'video' | null;
  title: string;
  caption: string;
  hashtags: string[];
  accountName: string;
  accountAvatar: string | null;
};

export default function PostPreview({
  platform,
  mediaUrl,
  mediaType,
  title,
  caption,
  hashtags,
  accountName,
  accountAvatar,
}: PostPreviewProps) {
  const t = useTranslations('Compose');
  const [igMode, setIgMode] = useState<'feed' | 'reel'>('reel');
  const handle = accountName ? `@${accountName.toLowerCase().replace(/\s+/g, '')}` : '@twojprofil';
  const avatarText = accountName ? accountName.substring(0, 2).toUpperCase() : 'SP';

  const fullText = [caption, hashtags.map(h => `#${h}`).join(' ')].filter(Boolean).join(' ');

  // Mocks background if media is empty
  const mediaBg = mediaUrl ? `url(${mediaUrl})` : 'linear-gradient(to bottom, #111827, #374151)';

  return (
    <div className="flex flex-col items-center bg-slate-900 rounded-2xl border border-slate-800 p-6 shadow-xl w-full max-w-[380px] mx-auto text-white">
      {/* Platform Selector within Preview */}
      <div className="flex items-center gap-2 mb-4 bg-slate-800 rounded-lg p-1 text-[11px] font-semibold">
        <span className="px-2 py-0.5 text-slate-400 capitalize">{t('previewPrefix')}: {platform}</span>
        {platform === 'instagram' && (
          <div className="flex gap-1 border-l border-slate-700 pl-1">
            <button
              onClick={() => setIgMode('reel')}
              className={`px-1.5 py-0.5 rounded ${igMode === 'reel' ? 'bg-[#7C3AED] text-white' : 'text-slate-400 hover:text-white'}`}
            >
              Reels
            </button>
            <button
              onClick={() => setIgMode('feed')}
              className={`px-1.5 py-0.5 rounded ${igMode === 'feed' ? 'bg-[#7C3AED] text-white' : 'text-slate-400 hover:text-white'}`}
            >
              Post
            </button>
          </div>
        )}
      </div>

      {/* Phone Shell */}
      <div className="w-[280px] h-[520px] rounded-[36px] border-[6px] border-slate-950 bg-black relative shadow-[0_25px_50px_-12px_rgba(0,0,0,0.5)] overflow-hidden flex flex-col select-none">
        {/* Phone Speaker Notch */}
        <div className="absolute top-0 left-1/2 transform -translate-x-1/2 w-[90px] h-[15px] bg-gradient-to-r from-[#A855F7] to-[#EC4899] rounded-b-xl z-50 flex items-center justify-center">
          <div className="w-10 h-1 bg-slate-800 rounded-full"></div>
        </div>

        {/* Dynamic platform mockups */}

        {/* 1. TIKTOK */}
        {platform === 'tiktok' && (
          <div className="w-full h-full relative flex flex-col justify-end p-3 text-xs" style={{ background: mediaBg, backgroundSize: 'cover', backgroundPosition: 'center' }}>
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/20 pointer-events-none"></div>

            {/* Right side interaction buttons */}
            <div className="absolute right-2 bottom-20 flex flex-col items-center gap-3 z-10 text-white">
              {/* Creator profile */}
              <div className="relative mb-2">
                {accountAvatar ? (
                  <img src={accountAvatar} className="w-[32px] h-[32px] rounded-full border border-white" alt="Avatar" />
                ) : (
                  <div className="w-[32px] h-[32px] rounded-full bg-slate-400 border border-white flex items-center justify-center text-[10px] font-bold text-slate-800">{avatarText}</div>
                )}
                <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-[#FE2C55] flex items-center justify-center text-white text-[9px] font-bold">+</div>
              </div>
              {/* Heart */}
              <div className="flex flex-col items-center">
                <div className="w-8 h-8 rounded-full bg-black/30 flex items-center justify-center"><span className="text-[16px]">❤️</span></div>
                <span className="text-[9px] mt-0.5 font-medium">9.1k</span>
              </div>
              {/* Comment */}
              <div className="flex flex-col items-center">
                <div className="w-8 h-8 rounded-full bg-black/30 flex items-center justify-center"><span className="text-[14px]">💬</span></div>
                <span className="text-[9px] mt-0.5 font-medium">108</span>
              </div>
              {/* Share */}
              <div className="flex flex-col items-center">
                <div className="w-8 h-8 rounded-full bg-black/30 flex items-center justify-center"><span className="text-[14px]">↪️</span></div>
                <span className="text-[9px] mt-0.5 font-medium">420</span>
              </div>
              {/* Music Disc */}
              <div className="w-7 h-7 rounded-full bg-slate-900 border-4 border-slate-800 flex items-center justify-center mt-2 animate-spin"><span className="text-[10px]">🎵</span></div>
            </div>

            {/* Bottom details */}
            <div className="z-10 max-w-[80%] text-white space-y-1.5 pr-2">
              <span className="font-bold text-[13px]">{handle}</span>
              <p className="line-clamp-3 text-[11.5px] leading-tight font-light">{fullText || t('emptyPostContent')}</p>
              <div className="flex items-center gap-1 text-[10px] text-[#A6E8FE] font-medium truncate">
                <span>🎵</span>
                <span>Oryginalny dźwięk — {accountName || 'Tagv User'}</span>
              </div>
            </div>
          </div>
        )}

        {/* 2. YOUTUBE SHORTS */}
        {platform === 'youtube' && (
          <div className="w-full h-full relative flex flex-col justify-end p-3 text-xs" style={{ background: mediaBg, backgroundSize: 'cover', backgroundPosition: 'center' }}>
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/30 pointer-events-none"></div>

            {/* Right side interaction buttons */}
            <div className="absolute right-2 bottom-16 flex flex-col items-center gap-4 z-10 text-white">
              <div className="flex flex-col items-center">
                <div className="w-8 h-8 rounded-full bg-black/20 flex items-center justify-center text-[15px]">👍</div>
                <span className="text-[9px] mt-0.5 font-semibold">12k</span>
              </div>
              <div className="flex flex-col items-center">
                <div className="w-8 h-8 rounded-full bg-black/20 flex items-center justify-center text-[15px]">👎</div>
                <span className="text-[9px] mt-0.5 font-semibold">Dislike</span>
              </div>
              <div className="flex flex-col items-center">
                <div className="w-8 h-8 rounded-full bg-black/20 flex items-center justify-center text-[15px]">💬</div>
                <span className="text-[9px] mt-0.5 font-semibold">45</span>
              </div>
              <div className="flex flex-col items-center">
                <div className="w-8 h-8 rounded-full bg-black/20 flex items-center justify-center text-[15px]">➡️</div>
                <span className="text-[9px] mt-0.5 font-semibold">Udostępnij</span>
              </div>
              <div className="w-7 h-7 rounded bg-[#FE2C55] flex items-center justify-center"><span className="text-[10px]">💿</span></div>
            </div>

            {/* Bottom details */}
            <div className="z-10 max-w-[82%] text-white space-y-2 pr-2">
              <div className="flex items-center gap-1.5">
                {accountAvatar ? (
                  <img src={accountAvatar} className="w-[24px] h-[24px] rounded-full" alt="Avatar" />
                ) : (
                  <div className="w-[24px] h-[24px] rounded-full bg-red-600 flex items-center justify-center text-[9px] font-bold text-white">{avatarText}</div>
                )}
                <span className="font-bold text-[12px]">{handle}</span>
                <button className="bg-red-600 text-white text-[9px] font-bold px-2 py-0.5 rounded-full">Subskrybuj</button>
              </div>
              <p className="line-clamp-2 text-[12px] font-semibold leading-tight">{title || t('emptyYoutubeTitle')}</p>
              <div className="text-[10px] text-slate-300 truncate font-light flex items-center gap-1">
                <span>⚡</span>
                <span>Zasilane przez tagv.io</span>
              </div>
            </div>
          </div>
        )}

        {/* 3. INSTAGRAM */}
        {platform === 'instagram' && igMode === 'reel' && (
          <div className="w-full h-full relative flex flex-col justify-end p-3 text-xs" style={{ background: mediaBg, backgroundSize: 'cover', backgroundPosition: 'center' }}>
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/20 pointer-events-none"></div>

            {/* Right side interaction buttons */}
            <div className="absolute right-2 bottom-16 flex flex-col items-center gap-4 z-10 text-white">
              <div className="flex flex-col items-center">
                <span className="text-[18px]">❤️</span>
                <span className="text-[9px] mt-0.5 font-medium">1.5k</span>
              </div>
              <div className="flex flex-col items-center">
                <span className="text-[16px]">💬</span>
                <span className="text-[9px] mt-0.5 font-medium">89</span>
              </div>
              <div className="flex flex-col items-center">
                <span className="text-[16px]">✈️</span>
                <span className="text-[9px] mt-0.5 font-medium">15</span>
              </div>
              <span className="text-[14px] mt-2">💾</span>
            </div>

            {/* Bottom details */}
            <div className="z-10 max-w-[80%] text-white space-y-2 pr-2">
              <div className="flex items-center gap-2">
                {accountAvatar ? (
                  <img src={accountAvatar} className="w-[26px] h-[26px] rounded-full border border-white/20" alt="Avatar" />
                ) : (
                  <div className="w-[26px] h-[26px] rounded-full bg-purple-600 flex items-center justify-center text-[10px] font-bold text-white">{avatarText}</div>
                )}
                <span className="font-semibold text-[12px]">{handle}</span>
                <span className="text-[10px] text-slate-300 font-medium">Obserwuj</span>
              </div>
              <p className="line-clamp-2 text-[11.5px] leading-tight font-normal">{fullText || t('emptyCaption')}</p>
            </div>
          </div>
        )}

        {/* 4. INSTAGRAM FEED POST */}
        {platform === 'instagram' && igMode === 'feed' && (
          <div className="w-full h-full bg-white text-slate-900 flex flex-col justify-between">
            {/* Header */}
            <div className="p-2 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                {accountAvatar ? (
                  <img src={accountAvatar} className="w-[24px] h-[24px] rounded-full" alt="Avatar" />
                ) : (
                  <div className="w-[24px] h-[24px] rounded-full bg-slate-200 flex items-center justify-center text-[9px] font-bold text-slate-600">{avatarText}</div>
                )}
                <span className="font-bold text-[11px]">{handle}</span>
              </div>
              <span className="text-[14px] text-slate-400">•••</span>
            </div>

            {/* Post Photo */}
            <div className="flex-1 min-h-0 relative flex items-center justify-center bg-slate-900 overflow-hidden">
              <div className="w-full h-full" style={{ background: mediaBg, backgroundSize: 'contain', backgroundRepeat: 'no-repeat', backgroundPosition: 'center' }}></div>
            </div>

            {/* Feed Actions */}
            <div className="p-2.5 space-y-1.5">
              <div className="flex items-center justify-between text-[16px]">
                <div className="flex items-center gap-3">
                  <span>❤️</span>
                  <span>💬</span>
                  <span>✈️</span>
                </div>
                <span>💾</span>
              </div>
              
              <div className="text-[11px] font-bold">120 polubień</div>

              <div className="text-[11px] leading-snug line-clamp-3">
                <span className="font-bold mr-1.5">{handle}</span>
                <span className="font-light">{fullText || t('emptyCaption')}</span>
              </div>
              
              <div className="text-[9px] text-slate-400 uppercase tracking-wide">Przed chwilą</div>
            </div>
          </div>
        )}

        {/* 5. FACEBOOK / OTHER DEFAULT */}
        {platform !== 'youtube' && platform !== 'tiktok' && platform !== 'instagram' && (
          <div className="w-full h-full bg-slate-50 text-slate-800 flex flex-col">
            {/* User header */}
            <div className="p-3 border-b border-slate-200 flex items-center gap-2.5 bg-white">
              {accountAvatar ? (
                <img src={accountAvatar} className="w-[28px] h-[28px] rounded-full" alt="Avatar" />
              ) : (
                <div className="w-[28px] h-[28px] rounded-full bg-blue-600 flex items-center justify-center text-[10px] font-bold text-white">{avatarText}</div>
              )}
              <div>
                <div className="font-bold text-[11.5px]">{accountName || 'Nazwa profilu'}</div>
                <div className="text-[9.5px] text-slate-400">Sponsorowane • 🕒</div>
              </div>
            </div>

            {/* Caption */}
            <div className="p-3 text-[11px] leading-relaxed bg-white border-b border-slate-100 max-h-[90px] overflow-y-auto">
              {fullText || t('emptyPostContent')}
            </div>

            {/* Content media */}
            <div className="flex-1 bg-slate-900 relative flex items-center justify-center overflow-hidden">
              <div className="w-full h-full" style={{ background: mediaBg, backgroundSize: 'contain', backgroundRepeat: 'no-repeat', backgroundPosition: 'center' }}></div>
            </div>

            {/* Action Bar */}
            <div className="p-2.5 bg-white border-t border-slate-200 flex justify-around text-[11px] text-slate-500 font-semibold flex-none">
              <span className="flex items-center gap-1">👍 Lubię to</span>
              <span className="flex items-center gap-1">💬 Skomentuj</span>
              <span className="flex items-center gap-1">✈️ Udostępnij</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
