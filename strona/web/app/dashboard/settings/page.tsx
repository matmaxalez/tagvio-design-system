'use client';

import { ChangeEvent, FormEvent, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations, useLocale } from 'next-intl';
import {
  getMe,
  getWorkspaceMembers,
  inviteWorkspaceMember,
  removeWorkspaceMember,
  updateWorkspaceMember,
  updateWorkspace,
  getWorkspaceDetails,
  getBrandVoices,
  createBrandVoice,
  updateBrandVoice,
  BrandVoice,
  MeResponse,
  WorkspaceMembersResponse,
  disable2fa,
  getBillingStatus,
  createCheckoutSession,
  createPortalSession,
  testApprovalWebhook,
  BillingStatus,
  listSessions,
  revokeSession,
  revokeAllSessions,
  UserSessionSummary,
  WorkspaceWebhook,
  RssFeed,
  listOutboundWebhooks,
  createOutboundWebhook,
  deleteOutboundWebhook,
  testOutboundWebhook,
  listRssFeeds,
  createRssFeed,
  deleteRssFeed,
  importRssFeedNow,
  exportWorkspaceTemplate,
  createWorkspaceFromTemplate,
  deleteAccount,
} from '../../../lib/api';
import { pickActiveWorkspace } from '../../../lib/workspace';
import { useDialog } from '../../../components/DialogProvider';
import RolePermissionsMatrix from '../../../components/RolePermissionsMatrix';
import { LOCALES, LOCALE_LABELS } from '../../../i18n/config';
import { TwoFactorSetup } from '../../../components/TwoFactorSetup';
import PushNotificationToggle from '../../../components/PushNotificationToggle';

const inviteRoles = ['admin', 'editor', 'viewer'];
const memberRoles = ['owner', 'admin', 'editor', 'viewer'];
const webhookEventTypes = ['post.published', 'post.failed', 'approval.requested', 'comment.received'];

// Full IANA timezone list from the runtime when available (all modern browsers),
// with a small curated fallback for older engines that lack supportedValuesOf.
const TIMEZONE_OPTIONS: string[] = (() => {
  const intl = Intl as unknown as { supportedValuesOf?: (key: string) => string[] };
  const zones = intl.supportedValuesOf?.('timeZone');
  if (zones && zones.length > 0) return zones;
  return [
    'UTC', 'Europe/Warsaw', 'Europe/Brussels', 'Europe/London', 'Europe/Berlin',
    'Europe/Paris', 'Europe/Madrid', 'America/New_York', 'America/Chicago',
    'America/Los_Angeles', 'America/Sao_Paulo', 'Asia/Tokyo', 'Asia/Singapore',
    'Asia/Dubai', 'Australia/Sydney',
  ];
})();

export default function SettingsPage() {
  const router = useRouter();
  const t = useTranslations('Settings');
  const tCommon = useTranslations('Common');
  const locale = useLocale();
  const { confirm } = useDialog();
  const [data, setData] = useState<MeResponse | null>(null);
  const [memberData, setMemberData] = useState<WorkspaceMembersResponse | null>(null);
  const [activeTab, setActiveTab] = useState<'general' | 'members' | 'roles' | 'ai' | 'integrations' | 'security' | 'billing' | 'danger'>('general');
  const [isLoading, setIsLoading] = useState(true);

  // Billing State
  const [billingStatus, setBillingStatus] = useState<BillingStatus | null>(null);
  const [billingError, setBillingError] = useState<string | null>(null);
  const [billingActionLoading, setBillingActionLoading] = useState<string | null>(null);

  // General Settings State
  const [workspaceName, setWorkspaceName] = useState('');
  const [timezone, setTimezone] = useState('Europe/Brussels');
  const [defaultLocale, setDefaultLocale] = useState('');
  const [generalSuccess, setGeneralSuccess] = useState(false);
  const [generalError, setGeneralError] = useState<string | null>(null);

  // Workspace Template State
  const [templateError, setTemplateError] = useState<string | null>(null);
  const [isExportingTemplate, setIsExportingTemplate] = useState(false);

  // Delete account
  const [deleteAccountPassword, setDeleteAccountPassword] = useState('');
  const [deleteAccountError, setDeleteAccountError] = useState<string | null>(null);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [isImportingTemplate, setIsImportingTemplate] = useState(false);
  const [newWorkspaceFromTemplateName, setNewWorkspaceFromTemplateName] = useState('');

  // AI Settings State
  const [openRouterApiKey, setOpenRouterApiKey] = useState('');
  const [aiModel, setAiModel] = useState('openai/gpt-4o-mini');
  const [hasOpenRouterKey, setHasOpenRouterKey] = useState(false);
  const [approvalSlackWebhookUrl, setApprovalSlackWebhookUrl] = useState('');
  const [approvalDiscordWebhookUrl, setApprovalDiscordWebhookUrl] = useState('');
  const [hasApprovalSlackWebhook, setHasApprovalSlackWebhook] = useState(false);
  const [hasApprovalDiscordWebhook, setHasApprovalDiscordWebhook] = useState(false);
  const [webhookTestResult, setWebhookTestResult] = useState<{ target: string; success: boolean; message: string } | null>(null);
  const [webhookTestLoading, setWebhookTestLoading] = useState<string | null>(null);
  const [aiSuccess, setAiSuccess] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [isSavingAi, setIsSavingAi] = useState(false);
  const [brandVoices, setBrandVoices] = useState<BrandVoice[]>([]);
  const [brandVoiceName, setBrandVoiceName] = useState('');
  const [brandVoiceTone, setBrandVoiceTone] = useState('');
  const [brandVoiceAudience, setBrandVoiceAudience] = useState('');
  const [brandVoiceForbiddenWords, setBrandVoiceForbiddenWords] = useState('');
  const [brandVoiceExamples, setBrandVoiceExamples] = useState('');

  // UTM Parameters State
  const [utmSourceTemplate, setUtmSourceTemplate] = useState('');
  const [utmMediumTemplate, setUtmMediumTemplate] = useState('');
  const [utmCampaignTemplate, setUtmCampaignTemplate] = useState('');
  const [utmSuccess, setUtmSuccess] = useState(false);
  const [utmError, setUtmError] = useState<string | null>(null);
  const [isSavingUtm, setIsSavingUtm] = useState(false);

  // Integrations State (outbound webhooks + RSS feeds)
  const [webhooks, setWebhooks] = useState<WorkspaceWebhook[]>([]);
  const [webhookUrl, setWebhookUrl] = useState('');
  const [webhookEvents, setWebhookEvents] = useState<string[]>([]);
  const [newWebhookSecret, setNewWebhookSecret] = useState<string | null>(null);
  const [webhookError, setWebhookError] = useState<string | null>(null);
  const [isSavingWebhook, setIsSavingWebhook] = useState(false);
  const [webhookActionId, setWebhookActionId] = useState<string | null>(null);
  const [webhookTestStatus, setWebhookTestStatus] = useState<{ id: string; message: string } | null>(null);

  const [rssFeeds, setRssFeeds] = useState<RssFeed[]>([]);
  const [rssFeedUrl, setRssFeedUrl] = useState('');
  const [rssFeedName, setRssFeedName] = useState('');
  const [rssFeedError, setRssFeedError] = useState<string | null>(null);
  const [isSavingRssFeed, setIsSavingRssFeed] = useState(false);
  const [rssFeedActionId, setRssFeedActionId] = useState<string | null>(null);
  const [rssImportStatus, setRssImportStatus] = useState<{ id: string; message: string } | null>(null);
  const [integrationsLoaded, setIntegrationsLoaded] = useState(false);

  // Invite Members State
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('editor');
  const [inviteMessage, setInviteMessage] = useState<{ text: string; link?: string } | null>(null);
  const [memberError, setMemberError] = useState<string | null>(null);
  const [isInviting, setIsInviting] = useState(false);
  const [busyMemberId, setBusyMemberId] = useState<string | null>(null);

  // Security / 2FA State
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [show2faSetup, setShow2faSetup] = useState(false);
  const [disable2faCode, setDisable2faCode] = useState('');
  const [showDisable2fa, setShowDisable2fa] = useState(false);
  const [twoFactorError, setTwoFactorError] = useState<string | null>(null);
  const [twoFactorSuccess, setTwoFactorSuccess] = useState<string | null>(null);

  // Active sessions state
  const [sessions, setSessions] = useState<UserSessionSummary[] | null>(null);
  const [sessionsError, setSessionsError] = useState<string | null>(null);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [revokingSessionId, setRevokingSessionId] = useState<string | null>(null);

  // Workspace 2FA enforcement
  const [requireTwoFactorForAdmins, setRequireTwoFactorForAdmins] = useState(false);
  const [twoFactorPolicySaving, setTwoFactorPolicySaving] = useState(false);
  const [twoFactorPolicyError, setTwoFactorPolicyError] = useState<string | null>(null);
  const [isDisabling2fa, setIsDisabling2fa] = useState(false);

  useEffect(() => {
    void loadSettings();
  }, []);

  useEffect(() => {
    if (activeTab === 'security' && sessions === null && !sessionsLoading) {
      void loadSessions();
    }
  }, [activeTab, sessions, sessionsLoading]);

  useEffect(() => {
    const workspaceId = pickActiveWorkspace(data?.workspaces)?.id;
    if (activeTab === 'integrations' && workspaceId && !integrationsLoaded) {
      void loadIntegrations(workspaceId);
    }
  }, [activeTab, data, integrationsLoaded]);

  async function loadSettings() {
    try {
      setIsLoading(true);
      const res = await getMe();
      setData(res);

      const workspaceShort = pickActiveWorkspace(res.workspaces);
      if (workspaceShort) {
        setWorkspaceName(workspaceShort.name);
        setTimezone(workspaceShort.defaultTimezone || 'Europe/Brussels');
        setDefaultLocale(workspaceShort.defaultLocale || '');

        const [membersRes, workspaceDetails, brandVoicesRes] = await Promise.all([
          getWorkspaceMembers(workspaceShort.id),
          getWorkspaceDetails(workspaceShort.id),
          getBrandVoices(workspaceShort.id),
        ]);

        setMemberData(membersRes);
        setBrandVoices(brandVoicesRes.brandVoices);

        getBillingStatus(workspaceShort.id)
          .then((res) => setBillingStatus(res.status))
          .catch((caught) => setBillingError(caught instanceof Error ? caught.message : t('billing.loadError')));

        const w = workspaceDetails.workspace;
        setAiModel(w.aiModel || 'openai/gpt-4o-mini');
        setHasOpenRouterKey(!!w.hasOpenRouterKey);
        setHasApprovalSlackWebhook(!!w.hasApprovalSlackWebhook);
        setHasApprovalDiscordWebhook(!!w.hasApprovalDiscordWebhook);
        setRequireTwoFactorForAdmins(!!w.requireTwoFactorForAdmins);
        setUtmSourceTemplate(w.utmSourceTemplate || '');
        setUtmMediumTemplate(w.utmMediumTemplate || '');
        setUtmCampaignTemplate(w.utmCampaignTemplate || '');
      }
    } catch {
      router.push('/login');
    } finally {
      setIsLoading(false);
    }
  }

  async function handleUpdateAi(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const workspace = pickActiveWorkspace(data?.workspaces);
    if (!workspace) return;

    setAiSuccess(false);
    setAiError(null);
    setIsSavingAi(true);

    try {
      const payload: any = { aiModel };
      if (openRouterApiKey) {
        payload.openRouterApiKey = openRouterApiKey;
      }
      if (approvalSlackWebhookUrl) {
        payload.approvalSlackWebhookUrl = approvalSlackWebhookUrl;
      }
      if (approvalDiscordWebhookUrl) {
        payload.approvalDiscordWebhookUrl = approvalDiscordWebhookUrl;
      }
      
      const res = await updateWorkspace(workspace.id, payload);
      setAiSuccess(true);
      setOpenRouterApiKey('');
      setApprovalSlackWebhookUrl('');
      setApprovalDiscordWebhookUrl('');
      setHasOpenRouterKey(res.workspace.hasOpenRouterKey ?? false);
      setHasApprovalSlackWebhook(res.workspace.hasApprovalSlackWebhook ?? false);
      setHasApprovalDiscordWebhook(res.workspace.hasApprovalDiscordWebhook ?? false);
    } catch (caught) {
      setAiError(caught instanceof Error ? caught.message : t('ai.saveError'));
    } finally {
      setIsSavingAi(false);
    }
  }

  async function handleCreateBrandVoice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const workspace = pickActiveWorkspace(data?.workspaces);
    if (!workspace) return;

    setAiSuccess(false);
    setAiError(null);
    setIsSavingAi(true);

    try {
      await createBrandVoice(workspace.id, {
        name: brandVoiceName,
        toneDescription: brandVoiceTone,
        targetAudience: brandVoiceAudience,
        forbiddenWords: splitMultilineOrComma(brandVoiceForbiddenWords),
        examplePosts: splitExamples(brandVoiceExamples),
        active: true,
      });

      const res = await getBrandVoices(workspace.id);
      setBrandVoices(res.brandVoices);
      setBrandVoiceName('');
      setBrandVoiceTone('');
      setBrandVoiceAudience('');
      setBrandVoiceForbiddenWords('');
      setBrandVoiceExamples('');
      setAiSuccess(true);
    } catch (caught) {
      setAiError(caught instanceof Error ? caught.message : t('brandVoice.saveError'));
    } finally {
      setIsSavingAi(false);
    }
  }

  async function handleActivateBrandVoice(id: string) {
    const workspace = pickActiveWorkspace(data?.workspaces);
    if (!workspace) return;

    setAiError(null);
    setIsSavingAi(true);

    try {
      await updateBrandVoice(workspace.id, id, { active: true });
      const res = await getBrandVoices(workspace.id);
      setBrandVoices(res.brandVoices);
    } catch (caught) {
      setAiError(caught instanceof Error ? caught.message : t('brandVoice.activateError'));
    } finally {
      setIsSavingAi(false);
    }
  }

  function splitMultilineOrComma(value: string): string[] {
    return value
      .split(/[\n,]/)
      .map((item) => item.trim())
      .filter(Boolean);
  }

  function splitExamples(value: string): string[] {
    return value
      .split(/\n---+\n/)
      .map((item) => item.trim())
      .filter(Boolean);
  }

  async function refreshMembers(workspaceId: string) {
    setMemberData(await getWorkspaceMembers(workspaceId));
  }

  async function handleUpdateWorkspace(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const workspace = pickActiveWorkspace(data?.workspaces);
    if (!workspace) return;

    setGeneralSuccess(false);
    setGeneralError(null);

    try {
      await updateWorkspace(workspace.id, { name: workspaceName, defaultTimezone: timezone, defaultLocale });
      setGeneralSuccess(true);
      
      // Refresh context
      const res = await getMe();
      setData(res);
    } catch (caught) {
      setGeneralError(caught instanceof Error ? caught.message : t('general.saveError'));
    }
  }

  async function handleExportTemplate() {
    const workspace = pickActiveWorkspace(data?.workspaces);
    if (!workspace) return;

    setTemplateError(null);
    setIsExportingTemplate(true);

    try {
      const { template } = await exportWorkspaceTemplate(workspace.id);
      const blob = new Blob([JSON.stringify(template, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `workspace-template-${workspace.slug || workspace.id}.json`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (caught) {
      setTemplateError(caught instanceof Error ? caught.message : t('template.exportError'));
    } finally {
      setIsExportingTemplate(false);
    }
  }

  async function handleImportTemplateFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (!newWorkspaceFromTemplateName.trim()) {
      setTemplateError(t('template.nameRequired'));
      return;
    }

    setTemplateError(null);
    setIsImportingTemplate(true);

    try {
      const text = await file.text();
      const template = JSON.parse(text);
      await createWorkspaceFromTemplate({ name: newWorkspaceFromTemplateName.trim(), template });
      router.push('/dashboard');
    } catch (caught) {
      setTemplateError(caught instanceof Error ? caught.message : t('template.importError'));
    } finally {
      setIsImportingTemplate(false);
    }
  }

  async function handleInviteMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const workspace = pickActiveWorkspace(data?.workspaces);
    if (!workspace) return;

    setMemberError(null);
    setInviteMessage(null);
    setIsInviting(true);

    try {
      const response = await inviteWorkspaceMember({ workspaceId: workspace.id, email: inviteEmail, role: inviteRole });
      setInviteEmail('');
      const inviteUrl = `${window.location.origin}/invitations/accept?token=${response.invitation.token}`;
      setInviteMessage({
        text: t('members.inviteGenerated'),
        link: inviteUrl,
      });
      await refreshMembers(workspace.id);
    } catch (caught) {
      setMemberError(caught instanceof Error ? caught.message : t('members.inviteError'));
    } finally {
      setIsInviting(false);
    }
  }

  async function handleRoleChange(memberId: string, role: string) {
    const workspace = pickActiveWorkspace(data?.workspaces);
    if (!workspace) return;

    setMemberError(null);
    setBusyMemberId(memberId);

    try {
      await updateWorkspaceMember({ workspaceId: workspace.id, memberId, role });
      await refreshMembers(workspace.id);
    } catch (caught) {
      setMemberError(caught instanceof Error ? caught.message : t('members.roleChangeError'));
    } finally {
      setBusyMemberId(null);
    }
  }

  async function handleRemoveMember(memberId: string) {
    const workspace = pickActiveWorkspace(data?.workspaces);
    if (!workspace) return;

    setMemberError(null);
    setBusyMemberId(memberId);

    try {
      await removeWorkspaceMember({ workspaceId: workspace.id, memberId });
      await refreshMembers(workspace.id);
    } catch (caught) {
      setMemberError(caught instanceof Error ? caught.message : t('members.removeError'));
    } finally {
      setBusyMemberId(null);
    }
  }

  async function handleDisable2fa() {
    if (disable2faCode.length !== 6) {
      setTwoFactorError(t('security.enterCode'));
      return;
    }
    setIsDisabling2fa(true);
    setTwoFactorError(null);
    try {
      await disable2fa(disable2faCode);
      setTwoFactorEnabled(false);
      setShowDisable2fa(false);
      setDisable2faCode('');
      setTwoFactorSuccess(t('security.twoFactorDisabled'));
    } catch (err) {
      setTwoFactorError((err as Error).message);
    } finally {
      setIsDisabling2fa(false);
    }
  }

  async function loadSessions() {
    setSessionsLoading(true);
    setSessionsError(null);
    try {
      const result = await listSessions();
      setSessions(result.sessions);
    } catch (err) {
      setSessionsError((err as Error).message);
    } finally {
      setSessionsLoading(false);
    }
  }

  async function handleRevokeSession(id: string) {
    setRevokingSessionId(id);
    setSessionsError(null);
    try {
      await revokeSession(id);
      setSessions((prev) => prev?.filter((s) => s.id !== id) ?? null);
    } catch (err) {
      setSessionsError((err as Error).message);
    } finally {
      setRevokingSessionId(null);
    }
  }

  async function handleRevokeAllSessions() {
    setSessionsLoading(true);
    setSessionsError(null);
    try {
      await revokeAllSessions();
      setSessions([]);
    } catch (err) {
      setSessionsError((err as Error).message);
    } finally {
      setSessionsLoading(false);
    }
  }

  async function handleToggleTwoFactorPolicy(next: boolean) {
    const workspace = pickActiveWorkspace(data?.workspaces);
    if (!workspace) return;

    setTwoFactorPolicySaving(true);
    setTwoFactorPolicyError(null);
    try {
      const res = await updateWorkspace(workspace.id, { requireTwoFactorForAdmins: next });
      setRequireTwoFactorForAdmins(!!res.workspace.requireTwoFactorForAdmins);
    } catch (err) {
      setTwoFactorPolicyError((err as Error).message);
    } finally {
      setTwoFactorPolicySaving(false);
    }
  }

  async function handleTestWebhook(target: 'slack' | 'discord') {
    const workspaceId = pickActiveWorkspace(data?.workspaces)?.id;
    if (!workspaceId) return;
    setWebhookTestLoading(target);
    setWebhookTestResult(null);
    try {
      const result = await testApprovalWebhook(workspaceId, target);
      setWebhookTestResult({ target, ...result });
    } catch (err) {
      setWebhookTestResult({ target, success: false, message: (err as Error).message });
    } finally {
      setWebhookTestLoading(null);
    }
  }

  async function handleUpdateUtm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const workspace = pickActiveWorkspace(data?.workspaces);
    if (!workspace) return;

    setUtmSuccess(false);
    setUtmError(null);
    setIsSavingUtm(true);

    try {
      await updateWorkspace(workspace.id, {
        utmSourceTemplate,
        utmMediumTemplate,
        utmCampaignTemplate,
      });
      setUtmSuccess(true);
    } catch (caught) {
      setUtmError(caught instanceof Error ? caught.message : t('utm.saveError'));
    } finally {
      setIsSavingUtm(false);
    }
  }

  async function loadIntegrations(workspaceId: string) {
    try {
      const [webhooksRes, feedsRes] = await Promise.all([
        listOutboundWebhooks(workspaceId),
        listRssFeeds(workspaceId),
      ]);
      setWebhooks(webhooksRes.webhooks);
      setRssFeeds(feedsRes.feeds);
      setIntegrationsLoaded(true);
    } catch (caught) {
      setWebhookError(caught instanceof Error ? caught.message : t('integrations.loadError'));
    }
  }

  function toggleWebhookEvent(eventType: string) {
    setWebhookEvents((prev) =>
      prev.includes(eventType) ? prev.filter((e) => e !== eventType) : [...prev, eventType],
    );
  }

  async function handleCreateWebhook(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const workspace = pickActiveWorkspace(data?.workspaces);
    if (!workspace) return;

    setWebhookError(null);
    setNewWebhookSecret(null);
    setIsSavingWebhook(true);

    try {
      const res = await createOutboundWebhook(workspace.id, { url: webhookUrl, events: webhookEvents });
      setWebhooks((prev) => [res.webhook, ...prev]);
      setNewWebhookSecret(res.webhook.secret || null);
      setWebhookUrl('');
      setWebhookEvents([]);
    } catch (caught) {
      setWebhookError(caught instanceof Error ? caught.message : t('webhooks.addError'));
    } finally {
      setIsSavingWebhook(false);
    }
  }

  async function handleDeleteWebhook(id: string) {
    const workspace = pickActiveWorkspace(data?.workspaces);
    if (!workspace) return;

    setWebhookError(null);
    setWebhookActionId(id);
    try {
      await deleteOutboundWebhook(workspace.id, id);
      setWebhooks((prev) => prev.filter((w) => w.id !== id));
    } catch (caught) {
      setWebhookError(caught instanceof Error ? caught.message : t('webhooks.deleteError'));
    } finally {
      setWebhookActionId(null);
    }
  }

  async function handleTestOutboundWebhook(id: string) {
    const workspace = pickActiveWorkspace(data?.workspaces);
    if (!workspace) return;

    setWebhookActionId(id);
    setWebhookTestStatus(null);
    try {
      await testOutboundWebhook(workspace.id, id);
      setWebhookTestStatus({ id, message: t('webhooks.testSent') });
    } catch (caught) {
      setWebhookTestStatus({ id, message: caught instanceof Error ? caught.message : t('webhooks.testError') });
    } finally {
      setWebhookActionId(null);
    }
  }

  async function handleCreateRssFeed(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const workspace = pickActiveWorkspace(data?.workspaces);
    if (!workspace) return;

    setRssFeedError(null);
    setIsSavingRssFeed(true);

    try {
      const res = await createRssFeed(workspace.id, { url: rssFeedUrl, name: rssFeedName });
      setRssFeeds((prev) => [res.feed, ...prev]);
      setRssFeedUrl('');
      setRssFeedName('');
    } catch (caught) {
      setRssFeedError(caught instanceof Error ? caught.message : t('rss.addError'));
    } finally {
      setIsSavingRssFeed(false);
    }
  }

  async function handleDeleteRssFeed(id: string) {
    const workspace = pickActiveWorkspace(data?.workspaces);
    if (!workspace) return;

    setRssFeedError(null);
    setRssFeedActionId(id);
    try {
      await deleteRssFeed(workspace.id, id);
      setRssFeeds((prev) => prev.filter((f) => f.id !== id));
    } catch (caught) {
      setRssFeedError(caught instanceof Error ? caught.message : t('rss.deleteError'));
    } finally {
      setRssFeedActionId(null);
    }
  }

  async function handleImportRssFeed(id: string) {
    const workspace = pickActiveWorkspace(data?.workspaces);
    if (!workspace) return;

    setRssFeedActionId(id);
    setRssImportStatus(null);
    try {
      const res = await importRssFeedNow(workspace.id, id);
      setRssImportStatus({ id, message: t('rss.importedCount', { count: res.importedCount }) });
      const feeds = await listRssFeeds(workspace.id);
      setRssFeeds(feeds.feeds);
    } catch (caught) {
      setRssImportStatus({ id, message: caught instanceof Error ? caught.message : t('rss.importError') });
    } finally {
      setRssFeedActionId(null);
    }
  }

  async function handleUpgrade(planCode: string) {
    const workspaceId = pickActiveWorkspace(data?.workspaces)?.id;
    if (!workspaceId) return;
    setBillingActionLoading(planCode);
    setBillingError(null);
    try {
      const { url } = await createCheckoutSession(
        workspaceId,
        planCode,
        `${window.location.origin}/dashboard/settings?billing=success`,
        `${window.location.origin}/dashboard/settings?billing=cancelled`,
      );
      window.location.href = url;
    } catch (err) {
      setBillingError((err as Error).message);
      setBillingActionLoading(null);
    }
  }

  async function handleManageBilling() {
    const workspaceId = pickActiveWorkspace(data?.workspaces)?.id;
    if (!workspaceId) return;
    setBillingActionLoading('portal');
    setBillingError(null);
    try {
      const { url } = await createPortalSession(workspaceId, `${window.location.origin}/dashboard/settings`);
      window.location.href = url;
    } catch (err) {
      setBillingError((err as Error).message);
      setBillingActionLoading(null);
    }
  }

  async function handleDeleteAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!(await confirm(t('danger.deleteAccountConfirm'), { title: t('danger.deleteAccountTitle'), danger: true, confirmText: t('danger.deleteAccountConfirmButton') }))) return;
    setDeletingAccount(true);
    setDeleteAccountError(null);
    try {
      await deleteAccount(deleteAccountPassword);
      router.push('/login');
    } catch (err) {
      setDeleteAccountError((err as Error).message);
    } finally {
      setDeletingAccount(false);
      setDeleteAccountPassword('');
    }
  }

  if (isLoading) {
    return (
      <div className="p-8">
        <p className="text-sm text-[#5B6180] dark:text-[#A6ADCC] animate-pulse">{t('loadingSettings')}</p>
      </div>
    );
  }

  const workspace = pickActiveWorkspace(data?.workspaces);
  if (!workspace) {
    return (
      <div className="p-8">
        <div className="max-w-md mx-auto text-center py-12">
          <h2 className="text-xl font-bold text-[#0B1020] dark:text-[#F5F7FF]">{t('noWorkspace.title')}</h2>
          <p className="text-sm text-[#5B6180] dark:text-[#A6ADCC] mt-2">{t('noWorkspace.description')}</p>
        </div>
      </div>
    );
  }

  const isOwnerOrAdmin = workspace.role === 'owner' || workspace.role === 'admin';

  return (
    <div className="p-8">
      <div className="mx-auto max-w-4xl grid gap-6">
        {/* Settings Header */}
        <header className="border-b border-[#E1E5F5] dark:border-[#232A45] pb-6">
          <h1 className="text-3xl font-bold tracking-tight text-[#0B1020] dark:text-[#F5F7FF]">{t('title')}</h1>
          <p className="text-sm text-[#5B6180] dark:text-[#A6ADCC] mt-2">
            {t('subtitle')}
          </p>
        </header>

        {/* Tabs navigation */}
        <div className="flex border-b border-[#E1E5F5] dark:border-[#232A45] -mt-2">
          <button
            onClick={() => setActiveTab('general')}
            className={`px-4 py-2 text-sm font-semibold border-b-2 transition-colors -mb-[2px] ${
              activeTab === 'general'
                ? 'border-[#7C3AED] text-[#7C3AED] dark:text-[#8B9CFF]'
                : 'border-transparent text-[#5B6180] dark:text-[#A6ADCC] hover:text-[#0B1020] dark:hover:text-[#F5F7FF]'
            }`}
          >
            {t('tabs.general')}
          </button>
          <button
            onClick={() => setActiveTab('members')}
            className={`px-4 py-2 text-sm font-semibold border-b-2 transition-colors -mb-[2px] ${
              activeTab === 'members'
                ? 'border-[#7C3AED] text-[#7C3AED] dark:text-[#8B9CFF]'
                : 'border-transparent text-[#5B6180] dark:text-[#A6ADCC] hover:text-[#0B1020] dark:hover:text-[#F5F7FF]'
            }`}
          >
           {t('tabs.members', { count: memberData?.members.length || 0 })}
          </button>
          {isOwnerOrAdmin && (
            <button
              onClick={() => setActiveTab('roles')}
              className={`px-4 py-2 text-sm font-semibold border-b-2 transition-colors -mb-[2px] ${
                activeTab === 'roles'
                  ? 'border-[#7C3AED] text-[#7C3AED] dark:text-[#8B9CFF]'
                  : 'border-transparent text-[#5B6180] dark:text-[#A6ADCC] hover:text-[#0B1020] dark:hover:text-[#F5F7FF]'
              }`}
            >
              {t('tabs.roles')}
            </button>
          )}
          <button
            onClick={() => setActiveTab('ai')}
            className={`px-4 py-2 text-sm font-semibold border-b-2 transition-colors -mb-[2px] ${
              activeTab === 'ai'
                ? 'border-[#7C3AED] text-[#7C3AED] dark:text-[#8B9CFF]'
                : 'border-transparent text-[#5B6180] dark:text-[#A6ADCC] hover:text-[#0B1020] dark:hover:text-[#F5F7FF]'
            }`}
          >
            {t('tabs.ai')}
          </button>
          <button
            onClick={() => setActiveTab('integrations')}
            className={`px-4 py-2 text-sm font-semibold border-b-2 transition-colors -mb-[2px] ${
              activeTab === 'integrations'
                ? 'border-[#7C3AED] text-[#7C3AED] dark:text-[#8B9CFF]'
                : 'border-transparent text-[#5B6180] dark:text-[#A6ADCC] hover:text-[#0B1020] dark:hover:text-[#F5F7FF]'
            }`}
          >
            {t('tabs.integrations')}
          </button>
          <button
            onClick={() => setActiveTab('security')}
            className={`px-4 py-2 text-sm font-semibold border-b-2 transition-colors -mb-[2px] ${
              activeTab === 'security'
                ? 'border-[#7C3AED] text-[#7C3AED] dark:text-[#8B9CFF]'
                : 'border-transparent text-[#5B6180] dark:text-[#A6ADCC] hover:text-[#0B1020] dark:hover:text-[#F5F7FF]'
            }`}
          >
            🔐 {t('tabs.security')}
          </button>
          <button
            onClick={() => setActiveTab('billing')}
            className={`px-4 py-2 text-sm font-semibold border-b-2 transition-colors -mb-[2px] ${
              activeTab === 'billing'
                ? 'border-[#7C3AED] text-[#7C3AED] dark:text-[#8B9CFF]'
                : 'border-transparent text-[#5B6180] dark:text-[#A6ADCC] hover:text-[#0B1020] dark:hover:text-[#F5F7FF]'
            }`}
          >
            {t('tabs.billing')}
          </button>
          <button
            onClick={() => setActiveTab('danger')}
            className={`px-4 py-2 text-sm font-semibold border-b-2 transition-colors -mb-[2px] ${
              activeTab === 'danger'
                ? 'border-[#EF4444] text-[#EF4444] dark:text-red-300'
                : 'border-transparent text-[#5B6180] dark:text-[#A6ADCC] hover:text-[#EF4444] dark:hover:text-red-300'
            }`}
          >
            {t('tabs.danger')}
          </button>
        </div>

        {/* Tab content */}
        <div className="mt-2">
          {activeTab === 'general' && (
            <div className="bg-white dark:bg-[#151A2B] rounded-xl border border-[#E1E5F5] dark:border-[#232A45] shadow-sm p-6 max-w-xl">
              <h2 className="text-base font-semibold text-[#0B1020] dark:text-[#F5F7FF] mb-4">{t('general.heading')}</h2>
              
              <form onSubmit={handleUpdateWorkspace} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#5B6180] dark:text-[#A6ADCC] mb-1.5">
                    {t('general.workspaceName')}
                  </label>
                  <input
                    type="text"
                    disabled={!isOwnerOrAdmin}
                    value={workspaceName}
                    onChange={(e) => setWorkspaceName(e.target.value)}
                    required
                    className="w-full rounded-lg border border-[#E1E5F5] dark:border-[#232A45] p-2.5 text-sm text-[#0B1020] dark:text-[#F5F7FF] focus:outline-none focus:ring-2 focus:ring-[#F1E9FE] focus:border-[#7C3AED] disabled:opacity-60"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#5B6180] dark:text-[#A6ADCC] mb-1.5">
                    {t('general.defaultTimezone')}
                  </label>
                  <select
                    disabled={!isOwnerOrAdmin}
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    required
                    className="w-full rounded-lg border border-[#E1E5F5] dark:border-[#232A45] bg-white dark:bg-[#151A2B] p-2.5 text-sm text-[#0B1020] dark:text-[#F5F7FF] focus:outline-none focus:ring-2 focus:ring-[#F1E9FE] focus:border-[#7C3AED] disabled:opacity-60"
                  >
                    {/* Preserve a previously-saved value even if the runtime list omits it */}
                    {timezone && !TIMEZONE_OPTIONS.includes(timezone) && (
                      <option value={timezone}>{timezone}</option>
                    )}
                    {TIMEZONE_OPTIONS.map((tz) => (
                      <option key={tz} value={tz}>{tz}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#5B6180] dark:text-[#A6ADCC] mb-1.5">
                    {t('general.defaultLanguage')}
                  </label>
                  <select
                    disabled={!isOwnerOrAdmin}
                    value={defaultLocale}
                    onChange={(e) => setDefaultLocale(e.target.value)}
                    className="w-full rounded-lg border border-[#E1E5F5] dark:border-[#232A45] bg-white dark:bg-[#151A2B] p-2.5 text-sm text-[#0B1020] dark:text-[#F5F7FF] focus:outline-none focus:ring-2 focus:ring-[#F1E9FE] focus:border-[#7C3AED] disabled:opacity-60"
                  >
                    <option value="">{t('general.defaultLanguageAuto')}</option>
                    {LOCALES.map((loc) => (
                      <option key={loc} value={loc}>{LOCALE_LABELS[loc]}</option>
                    ))}
                  </select>
                  <p className="mt-1.5 text-xs text-[#8A90B5] dark:text-[#A6ADCC]">{t('general.defaultLanguageHint')}</p>
                </div>

                {generalSuccess && (
                  <p className="text-xs text-[#16A34A] dark:text-emerald-300 bg-[#DCFCE7] dark:bg-emerald-900/30 border border-[#16A34A]/20 dark:border-emerald-900/40 rounded-lg p-2.5">
                    {t('general.success')}
                  </p>
                )}

                {generalError && (
                  <p className="text-xs text-[#EF4444] dark:text-red-300 bg-[#FEE2E2] dark:bg-red-900/30 border border-[#EF4444]/20 dark:border-red-900/40 rounded-lg p-2.5">
                    {generalError}
                  </p>
                )}

                {isOwnerOrAdmin && (
                  <button
                    type="submit"
                    className="px-4 py-2.5 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-semibold text-sm transition-colors"
                  >
                    {t('general.saveButton')}
                  </button>
                )}
              </form>

              <div className="mt-6 border-t border-[#E1E5F5] dark:border-[#232A45] pt-5">
                <h3 className="text-sm font-semibold text-[#0B1020] dark:text-[#F5F7FF] mb-1">{t('brandVoice.heading')}</h3>
                <p className="text-xs text-[#5B6180] dark:text-[#A6ADCC] mb-4">
                  {t('brandVoice.description')}
                </p>

                {brandVoices.length > 0 && (
                  <div className="mb-4 grid gap-2">
                    {brandVoices.map((voice) => (
                      <div key={voice.id} className="rounded-lg border border-[#E1E5F5] dark:border-[#232A45] bg-[#F2F4FA] dark:bg-[#1C2340] p-3">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-sm font-semibold text-[#0B1020] dark:text-[#F5F7FF]">{voice.name}</p>
                            <p className="mt-0.5 text-xs text-[#5B6180] dark:text-[#A6ADCC] line-clamp-2">{voice.toneDescription}</p>
                          </div>
                          {voice.active ? (
                            <span className="rounded-full bg-green-50 dark:bg-emerald-900/30 px-2 py-0.5 text-[10px] font-semibold text-green-700 dark:text-emerald-300">
                              {t('brandVoice.active')}
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleActivateBrandVoice(voice.id)}
                              disabled={!isOwnerOrAdmin || isSavingAi}
                              className="rounded border border-[#D9DBE8] dark:border-[#2A3050] bg-white dark:bg-[#151A2B] px-2 py-1 text-[10px] font-semibold text-[#7C3AED] dark:text-[#8B9CFF] disabled:opacity-60"
                            >
                              {t('brandVoice.activate')}
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <form onSubmit={handleCreateBrandVoice} className="grid gap-3">
                  <input
                    className="w-full rounded-lg border border-[#E1E5F5] dark:border-[#232A45] p-2.5 text-sm text-[#0B1020] dark:text-[#F5F7FF]"
                    value={brandVoiceName}
                    onChange={(event) => setBrandVoiceName(event.target.value)}
                    placeholder={t('brandVoice.namePlaceholder')}
                    disabled={!isOwnerOrAdmin || isSavingAi}
                    required
                  />
                  <textarea
                    className="w-full rounded-lg border border-[#E1E5F5] dark:border-[#232A45] p-2.5 text-sm text-[#0B1020] dark:text-[#F5F7FF]"
                    rows={3}
                    value={brandVoiceTone}
                    onChange={(event) => setBrandVoiceTone(event.target.value)}
                    placeholder={t('brandVoice.tonePlaceholder')}
                    disabled={!isOwnerOrAdmin || isSavingAi}
                    required
                  />
                  <textarea
                    className="w-full rounded-lg border border-[#E1E5F5] dark:border-[#232A45] p-2.5 text-sm text-[#0B1020] dark:text-[#F5F7FF]"
                    rows={2}
                    value={brandVoiceAudience}
                    onChange={(event) => setBrandVoiceAudience(event.target.value)}
                    placeholder={t('brandVoice.audiencePlaceholder')}
                    disabled={!isOwnerOrAdmin || isSavingAi}
                    required
                  />
                  <input
                    className="w-full rounded-lg border border-[#E1E5F5] dark:border-[#232A45] p-2.5 text-sm text-[#0B1020] dark:text-[#F5F7FF]"
                    value={brandVoiceForbiddenWords}
                    onChange={(event) => setBrandVoiceForbiddenWords(event.target.value)}
                    placeholder={t('brandVoice.forbiddenPlaceholder')}
                    disabled={!isOwnerOrAdmin || isSavingAi}
                  />
                  <textarea
                    className="w-full rounded-lg border border-[#E1E5F5] dark:border-[#232A45] p-2.5 text-sm text-[#0B1020] dark:text-[#F5F7FF]"
                    rows={4}
                    value={brandVoiceExamples}
                    onChange={(event) => setBrandVoiceExamples(event.target.value)}
                    placeholder={t('brandVoice.examplesPlaceholder')}
                    disabled={!isOwnerOrAdmin || isSavingAi}
                  />

                  {isOwnerOrAdmin && (
                    <button
                      type="submit"
                      disabled={isSavingAi}
                      className="w-fit rounded-lg bg-[#0B1020] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
                    >
                      {t('brandVoice.saveButton')}
                    </button>
                  )}
                </form>
              </div>

              <div className="mt-6 border-t border-[#E1E5F5] dark:border-[#232A45] pt-5">
                <h3 className="text-sm font-semibold text-[#0B1020] dark:text-[#F5F7FF] mb-1">{t('template.heading')}</h3>
                <p className="text-xs text-[#5B6180] dark:text-[#A6ADCC] mb-4">
                  {t('template.description')}
                </p>

                {templateError && (
                  <p className="mb-3 text-xs text-[#EF4444] dark:text-red-300 bg-[#FEE2E2] dark:bg-red-900/30 border border-[#EF4444]/20 dark:border-red-900/40 rounded-lg p-2.5">
                    {templateError}
                  </p>
                )}

                {isOwnerOrAdmin && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <button
                        type="button"
                        onClick={handleExportTemplate}
                        disabled={isExportingTemplate}
                        className="w-full rounded-lg border border-[#D9DBE8] dark:border-[#2A3050] bg-white dark:bg-[#151A2B] px-4 py-2.5 text-sm font-semibold text-[#7C3AED] dark:text-[#8B9CFF] disabled:opacity-60"
                      >
                        {isExportingTemplate ? t('template.exporting') : t('template.exportButton')}
                      </button>
                    </div>

                    <div>
                      <input
                        type="text"
                        value={newWorkspaceFromTemplateName}
                        onChange={(event) => setNewWorkspaceFromTemplateName(event.target.value)}
                        placeholder={t('template.newNamePlaceholder')}
                        className="mb-2 w-full rounded-lg border border-[#E1E5F5] dark:border-[#232A45] p-2.5 text-sm text-[#0B1020] dark:text-[#F5F7FF]"
                      />
                      <label className="block w-full cursor-pointer rounded-lg bg-[#0B1020] px-4 py-2.5 text-center text-sm font-semibold text-white disabled:opacity-60">
                        {isImportingTemplate ? t('template.creating') : t('template.importButton')}
                        <input
                          type="file"
                          accept="application/json"
                          onChange={handleImportTemplateFile}
                          disabled={isImportingTemplate}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>
                )}
              </div>

              {pickActiveWorkspace(data?.workspaces)?.id && <PushNotificationToggle workspaceId={pickActiveWorkspace(data?.workspaces)!.id} />}
            </div>
          )}

          {activeTab === 'roles' && isOwnerOrAdmin && (
            <div className="bg-white dark:bg-[#151A2B] rounded-xl border border-[#E1E5F5] dark:border-[#232A45] shadow-sm p-6">
              <RolePermissionsMatrix workspaceId={workspace.id} myRole={workspace.role} />
            </div>
          )}

          {activeTab === 'ai' && (
            <div className="bg-white dark:bg-[#151A2B] rounded-xl border border-[#E1E5F5] dark:border-[#232A45] shadow-sm p-6 max-w-xl">
              <h2 className="text-base font-semibold text-[#0B1020] dark:text-[#F5F7FF] mb-1">{t('ai.heading')}</h2>
              <p className="text-xs text-[#5B6180] dark:text-[#A6ADCC] mb-5">
                {t('ai.description')}
              </p>
              
              <form onSubmit={handleUpdateAi} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#5B6180] dark:text-[#A6ADCC] mb-1.5">
                    {t('ai.defaultModel')}
                  </label>
                  <select
                    disabled={!isOwnerOrAdmin || isSavingAi}
                    value={aiModel}
                    onChange={(e) => setAiModel(e.target.value)}
                    className="w-full rounded-lg border border-[#E1E5F5] dark:border-[#232A45] p-2.5 text-sm text-[#0B1020] dark:text-[#F5F7FF] bg-white dark:bg-[#151A2B] focus:outline-none focus:ring-2 focus:ring-[#F1E9FE] focus:border-[#7C3AED]"
                  >
                    <option value="openai/gpt-4o-mini">{t('ai.modelOptions.gpt4oMini')}</option>
                    <option value="openai/gpt-4o">{t('ai.modelOptions.gpt4o')}</option>
                    <option value="google/gemini-1.5-flash">{t('ai.modelOptions.geminiFlash')}</option>
                    <option value="google/gemini-1.5-pro">{t('ai.modelOptions.geminiPro')}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#5B6180] dark:text-[#A6ADCC] mb-1.5 flex items-center justify-between">
                    <span>{t('ai.openRouterKey')}</span>
                    {hasOpenRouterKey && (
                      <span className="text-[10px] bg-green-50 dark:bg-emerald-900/30 text-green-700 dark:text-emerald-300 px-1.5 py-0.5 rounded border border-green-200 dark:border-emerald-900/40">
                        {t('ai.configured')}
                      </span>
                    )}
                  </label>
                  <input
                    type="password"
                    placeholder={hasOpenRouterKey ? t('ai.keyMaskedOverride') : t('ai.openRouterKeyPlaceholder')}
                    disabled={!isOwnerOrAdmin || isSavingAi}
                    value={openRouterApiKey}
                    onChange={(e) => setOpenRouterApiKey(e.target.value)}
                    className="w-full rounded-lg border border-[#E1E5F5] dark:border-[#232A45] p-2.5 text-sm text-[#0B1020] dark:text-[#F5F7FF] focus:outline-none focus:ring-2 focus:ring-[#F1E9FE] focus:border-[#7C3AED]"
                  />
                </div>

                <div className="border-t border-[#E1E5F5] dark:border-[#232A45] pt-4">
                  <h3 className="text-sm font-semibold text-[#0B1020] dark:text-[#F5F7FF] mb-1">{t('ai.approvalHeading')}</h3>
                  <p className="text-xs text-[#5B6180] dark:text-[#A6ADCC] mb-4">
                    {t('ai.approvalDescription')}
                  </p>

                  <div className="grid gap-4">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-[#5B6180] dark:text-[#A6ADCC] mb-1.5 flex items-center justify-between">
                        <span>{t('ai.slackWebhookUrl')}</span>
                        {hasApprovalSlackWebhook && (
                          <span className="text-[10px] bg-green-50 dark:bg-emerald-900/30 text-green-700 dark:text-emerald-300 px-1.5 py-0.5 rounded border border-green-200 dark:border-emerald-900/40">
                            {t('ai.configured')}
                          </span>
                        )}
                      </label>
                      <input
                        type="password"
                        placeholder={hasApprovalSlackWebhook ? t('ai.webhookOverridePlaceholder') : "https://hooks.slack.com/services/..."}
                        disabled={!isOwnerOrAdmin || isSavingAi}
                        value={approvalSlackWebhookUrl}
                        onChange={(e) => setApprovalSlackWebhookUrl(e.target.value)}
                        className="w-full rounded-lg border border-[#E1E5F5] dark:border-[#232A45] p-2.5 text-sm text-[#0B1020] dark:text-[#F5F7FF] focus:outline-none focus:ring-2 focus:ring-[#F1E9FE] focus:border-[#7C3AED]"
                      />
                      {hasApprovalSlackWebhook && (
                        <button
                          type="button"
                          onClick={() => handleTestWebhook('slack')}
                          disabled={webhookTestLoading !== null}
                          className="mt-1.5 text-xs font-semibold text-[#7C3AED] dark:text-[#8B9CFF] disabled:opacity-50"
                        >
                          {webhookTestLoading === 'slack' ? t('ai.sendingTest') : t('ai.sendTest')}
                        </button>
                      )}
                      {webhookTestResult?.target === 'slack' && (
                        <p className={`mt-1 text-xs ${webhookTestResult.success ? 'text-[#16A34A] dark:text-emerald-300' : 'text-[#EF4444] dark:text-red-300'}`}>
                          {webhookTestResult.message}
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-[#5B6180] dark:text-[#A6ADCC] mb-1.5 flex items-center justify-between">
                        <span>{t('ai.discordWebhookUrl')}</span>
                        {hasApprovalDiscordWebhook && (
                          <span className="text-[10px] bg-green-50 dark:bg-emerald-900/30 text-green-700 dark:text-emerald-300 px-1.5 py-0.5 rounded border border-green-200 dark:border-emerald-900/40">
                            {t('ai.configured')}
                          </span>
                        )}
                      </label>
                      <input
                        type="password"
                        placeholder={hasApprovalDiscordWebhook ? t('ai.webhookOverridePlaceholder') : "https://discord.com/api/webhooks/..."}
                        disabled={!isOwnerOrAdmin || isSavingAi}
                        value={approvalDiscordWebhookUrl}
                        onChange={(e) => setApprovalDiscordWebhookUrl(e.target.value)}
                        className="w-full rounded-lg border border-[#E1E5F5] dark:border-[#232A45] p-2.5 text-sm text-[#0B1020] dark:text-[#F5F7FF] focus:outline-none focus:ring-2 focus:ring-[#F1E9FE] focus:border-[#7C3AED]"
                      />
                      {hasApprovalDiscordWebhook && (
                        <button
                          type="button"
                          onClick={() => handleTestWebhook('discord')}
                          disabled={webhookTestLoading !== null}
                          className="mt-1.5 text-xs font-semibold text-[#7C3AED] dark:text-[#8B9CFF] disabled:opacity-50"
                        >
                          {webhookTestLoading === 'discord' ? t('ai.sendingTest') : t('ai.sendTest')}
                        </button>
                      )}
                      {webhookTestResult?.target === 'discord' && (
                        <p className={`mt-1 text-xs ${webhookTestResult.success ? 'text-[#16A34A] dark:text-emerald-300' : 'text-[#EF4444] dark:text-red-300'}`}>
                          {webhookTestResult.message}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {aiSuccess && (
                  <p className="text-xs text-[#16A34A] dark:text-emerald-300 bg-[#DCFCE7] dark:bg-emerald-900/30 border border-[#16A34A]/20 dark:border-emerald-900/40 rounded-lg p-2.5">
                    {t('ai.success')}
                  </p>
                )}

                {aiError && (
                  <p className="text-xs text-[#EF4444] dark:text-red-300 bg-[#FEE2E2] dark:bg-red-900/30 border border-[#EF4444]/20 dark:border-red-900/40 rounded-lg p-2.5">
                    {aiError}
                  </p>
                )}

                {isOwnerOrAdmin && (
                  <button
                    type="submit"
                    disabled={isSavingAi}
                    className="px-4 py-2.5 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-semibold text-sm transition-colors disabled:opacity-60"
                  >
                    {isSavingAi ? t('saving') : t('ai.saveButton')}
                  </button>
                )}
              </form>

              <div className="mt-6 border-t border-[#E1E5F5] dark:border-[#232A45] pt-5">
                <h3 className="text-sm font-semibold text-[#0B1020] dark:text-[#F5F7FF] mb-1">{t('utm.heading')}</h3>
                <p className="text-xs text-[#5B6180] dark:text-[#A6ADCC] mb-4">
                  {t('utm.description')}
                  {' '}<code className="font-mono">{'{platform}'}</code>, <code className="font-mono">{'{date}'}</code>, <code className="font-mono">{'{post_id}'}</code>.
                </p>

                <form onSubmit={handleUpdateUtm} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-[#5B6180] dark:text-[#A6ADCC] mb-1.5">
                      utm_source
                    </label>
                    <input
                      type="text"
                      disabled={!isOwnerOrAdmin || isSavingUtm}
                      value={utmSourceTemplate}
                      onChange={(e) => setUtmSourceTemplate(e.target.value)}
                      placeholder="{platform}"
                      className="w-full rounded-lg border border-[#E1E5F5] dark:border-[#232A45] p-2.5 text-sm text-[#0B1020] dark:text-[#F5F7FF] focus:outline-none focus:ring-2 focus:ring-[#F1E9FE] focus:border-[#7C3AED]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-[#5B6180] dark:text-[#A6ADCC] mb-1.5">
                      utm_medium
                    </label>
                    <input
                      type="text"
                      disabled={!isOwnerOrAdmin || isSavingUtm}
                      value={utmMediumTemplate}
                      onChange={(e) => setUtmMediumTemplate(e.target.value)}
                      placeholder="social"
                      className="w-full rounded-lg border border-[#E1E5F5] dark:border-[#232A45] p-2.5 text-sm text-[#0B1020] dark:text-[#F5F7FF] focus:outline-none focus:ring-2 focus:ring-[#F1E9FE] focus:border-[#7C3AED]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-[#5B6180] dark:text-[#A6ADCC] mb-1.5">
                      utm_campaign
                    </label>
                    <input
                      type="text"
                      disabled={!isOwnerOrAdmin || isSavingUtm}
                      value={utmCampaignTemplate}
                      onChange={(e) => setUtmCampaignTemplate(e.target.value)}
                      placeholder="{post_id}-{date}"
                      className="w-full rounded-lg border border-[#E1E5F5] dark:border-[#232A45] p-2.5 text-sm text-[#0B1020] dark:text-[#F5F7FF] focus:outline-none focus:ring-2 focus:ring-[#F1E9FE] focus:border-[#7C3AED]"
                    />
                  </div>

                  {utmSuccess && (
                    <p className="text-xs text-[#16A34A] dark:text-emerald-300 bg-[#DCFCE7] dark:bg-emerald-900/30 border border-[#16A34A]/20 dark:border-emerald-900/40 rounded-lg p-2.5">
                      {t('utm.success')}
                    </p>
                  )}

                  {utmError && (
                    <p className="text-xs text-[#EF4444] dark:text-red-300 bg-[#FEE2E2] dark:bg-red-900/30 border border-[#EF4444]/20 dark:border-red-900/40 rounded-lg p-2.5">
                      {utmError}
                    </p>
                  )}

                  {isOwnerOrAdmin && (
                    <button
                      type="submit"
                      disabled={isSavingUtm}
                      className="px-4 py-2.5 rounded-lg bg-[#0B1020] hover:bg-black text-white font-semibold text-sm transition-colors disabled:opacity-60"
                    >
                      {isSavingUtm ? t('saving') : t('utm.saveButton')}
                    </button>
                  )}
                </form>
              </div>
            </div>
          )}

          {activeTab === 'integrations' && (
            <div className="grid gap-6 max-w-2xl">
              <div className="bg-white dark:bg-[#151A2B] rounded-xl border border-[#E1E5F5] dark:border-[#232A45] shadow-sm p-6">
                <h2 className="text-base font-semibold text-[#0B1020] dark:text-[#F5F7FF] mb-1">{t('webhooks.heading')}</h2>
                <p className="text-xs text-[#5B6180] dark:text-[#A6ADCC] mb-4">
                  {t.rich('webhooks.description', { code: (chunks) => <code className="font-mono">{chunks}</code> })}
                </p>

                {webhookError && (
                  <p className="mb-3 text-xs text-[#EF4444] dark:text-red-300 bg-[#FEE2E2] dark:bg-red-900/30 border border-[#EF4444]/20 dark:border-red-900/40 rounded-lg p-2.5">
                    {webhookError}
                  </p>
                )}

                {newWebhookSecret && (
                  <div className="mb-4 text-xs bg-[#FFF8E1] dark:bg-amber-900/30 border border-[#F2C94C]/40 dark:border-amber-900/40 rounded-lg p-3 space-y-2">
                    <p className="text-[#8A6D1A] dark:text-amber-300 font-semibold">
                      {t('webhooks.secretWarning')}
                    </p>
                    <input
                      type="text"
                      readOnly
                      value={newWebhookSecret}
                      onClick={(e) => (e.target as HTMLInputElement).select()}
                      className="w-full bg-white dark:bg-[#151A2B] border border-[#E1E5F5] dark:border-[#232A45] rounded p-1 text-[10px] font-mono text-[#5B6180] dark:text-[#A6ADCC]"
                    />
                  </div>
                )}

                {isOwnerOrAdmin && (
                  <form onSubmit={handleCreateWebhook} className="space-y-3 mb-5">
                    <input
                      type="url"
                      required
                      placeholder="https://hooks.zapier.com/..."
                      value={webhookUrl}
                      onChange={(e) => setWebhookUrl(e.target.value)}
                      disabled={isSavingWebhook}
                      className="w-full rounded-lg border border-[#E1E5F5] dark:border-[#232A45] p-2.5 text-sm text-[#0B1020] dark:text-[#F5F7FF] focus:outline-none focus:ring-2 focus:ring-[#F1E9FE] focus:border-[#7C3AED]"
                    />
                    <div className="flex flex-wrap gap-3">
                      {webhookEventTypes.map((eventType) => (
                        <label key={eventType} className="flex items-center gap-1.5 text-xs text-[#5B6180] dark:text-[#A6ADCC]">
                          <input
                            type="checkbox"
                            checked={webhookEvents.includes(eventType)}
                            onChange={() => toggleWebhookEvent(eventType)}
                            disabled={isSavingWebhook}
                          />
                          {eventType}
                        </label>
                      ))}
                    </div>
                    <button
                      type="submit"
                      disabled={isSavingWebhook || webhookEvents.length === 0}
                      className="px-4 py-2 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-semibold text-xs transition-colors disabled:opacity-60"
                    >
                      {isSavingWebhook ? t('adding') : t('webhooks.addButton')}
                    </button>
                  </form>
                )}

                <div className="divide-y divide-[#EEF1FA] dark:divide-[#232A45]">
                  {webhooks.length === 0 && (
                    <p className="text-sm text-[#8A90B5] dark:text-[#A6ADCC] py-2">{t('webhooks.empty')}</p>
                  )}
                  {webhooks.map((hook) => (
                    <div key={hook.id} className="py-3 flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#0B1020] dark:text-[#F5F7FF] truncate">{hook.url}</p>
                        <p className="text-xs text-[#8A90B5] dark:text-[#A6ADCC]">{hook.events.join(', ')}</p>
                        {webhookTestStatus?.id === hook.id && (
                          <p className="text-xs text-[#7C3AED] dark:text-[#8B9CFF] mt-1">{webhookTestStatus.message}</p>
                        )}
                      </div>
                      {isOwnerOrAdmin && (
                        <div className="flex items-center gap-2 flex-none">
                          <button
                            onClick={() => handleTestOutboundWebhook(hook.id)}
                            disabled={webhookActionId === hook.id}
                            className="text-xs font-semibold text-[#7C3AED] dark:text-[#8B9CFF] hover:underline px-2 py-1 disabled:opacity-50"
                          >
                            {t('webhooks.sendTest')}
                          </button>
                          <button
                            onClick={() => handleDeleteWebhook(hook.id)}
                            disabled={webhookActionId === hook.id}
                            className="text-xs font-semibold text-[#EF4444] dark:text-red-300 hover:underline px-2 py-1 disabled:opacity-50"
                          >
                            {tCommon('delete')}
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white dark:bg-[#151A2B] rounded-xl border border-[#E1E5F5] dark:border-[#232A45] shadow-sm p-6">
                <h2 className="text-base font-semibold text-[#0B1020] dark:text-[#F5F7FF] mb-1">{t('rss.heading')}</h2>
                <p className="text-xs text-[#5B6180] dark:text-[#A6ADCC] mb-4">
                  {t('rss.description')}
                </p>

                {rssFeedError && (
                  <p className="mb-3 text-xs text-[#EF4444] dark:text-red-300 bg-[#FEE2E2] dark:bg-red-900/30 border border-[#EF4444]/20 dark:border-red-900/40 rounded-lg p-2.5">
                    {rssFeedError}
                  </p>
                )}

                {isOwnerOrAdmin && (
                  <form onSubmit={handleCreateRssFeed} className="grid gap-3 sm:grid-cols-[2fr_1fr_auto] mb-5">
                    <input
                      type="url"
                      required
                      placeholder="https://example.com/feed.xml"
                      value={rssFeedUrl}
                      onChange={(e) => setRssFeedUrl(e.target.value)}
                      disabled={isSavingRssFeed}
                      className="w-full rounded-lg border border-[#E1E5F5] dark:border-[#232A45] p-2.5 text-sm text-[#0B1020] dark:text-[#F5F7FF] focus:outline-none focus:ring-2 focus:ring-[#F1E9FE] focus:border-[#7C3AED]"
                    />
                    <input
                      type="text"
                      required
                      placeholder={t('rss.namePlaceholder')}
                      value={rssFeedName}
                      onChange={(e) => setRssFeedName(e.target.value)}
                      disabled={isSavingRssFeed}
                      className="w-full rounded-lg border border-[#E1E5F5] dark:border-[#232A45] p-2.5 text-sm text-[#0B1020] dark:text-[#F5F7FF] focus:outline-none focus:ring-2 focus:ring-[#F1E9FE] focus:border-[#7C3AED]"
                    />
                    <button
                      type="submit"
                      disabled={isSavingRssFeed}
                      className="px-4 py-2.5 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-semibold text-xs transition-colors disabled:opacity-60"
                    >
                      {isSavingRssFeed ? t('adding') : t('rss.addButton')}
                    </button>
                  </form>
                )}

                <div className="divide-y divide-[#EEF1FA] dark:divide-[#232A45]">
                  {rssFeeds.length === 0 && (
                    <p className="text-sm text-[#8A90B5] dark:text-[#A6ADCC] py-2">{t('rss.empty')}</p>
                  )}
                  {rssFeeds.map((feed) => (
                    <div key={feed.id} className="py-3 flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#0B1020] dark:text-[#F5F7FF] truncate">{feed.name}</p>
                        <p className="text-xs text-[#8A90B5] dark:text-[#A6ADCC] truncate">{feed.url}</p>
                        <p className="text-xs text-[#8A90B5] dark:text-[#A6ADCC]">
                          {feed.lastFetchedAt
                            ? t('rss.lastImport', { date: new Date(feed.lastFetchedAt).toLocaleString(locale) })
                            : t('rss.noImports')}{' '}
                          · {t('rss.importedSuffix', { count: feed.importedCount })}
                        </p>
                        {rssImportStatus?.id === feed.id && (
                          <p className="text-xs text-[#7C3AED] dark:text-[#8B9CFF] mt-1">{rssImportStatus.message}</p>
                        )}
                      </div>
                      {isOwnerOrAdmin && (
                        <div className="flex items-center gap-2 flex-none">
                          <button
                            onClick={() => handleImportRssFeed(feed.id)}
                            disabled={rssFeedActionId === feed.id}
                            className="text-xs font-semibold text-[#7C3AED] dark:text-[#8B9CFF] hover:underline px-2 py-1 disabled:opacity-50"
                          >
                            {t('rss.importNow')}
                          </button>
                          <button
                            onClick={() => handleDeleteRssFeed(feed.id)}
                            disabled={rssFeedActionId === feed.id}
                            className="text-xs font-semibold text-[#EF4444] dark:text-red-300 hover:underline px-2 py-1 disabled:opacity-50"
                          >
                            {tCommon('delete')}
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'members' && (
            <div className="grid gap-6 md:grid-cols-3">
              {/* Members List */}
              <div className="bg-white dark:bg-[#151A2B] rounded-xl border border-[#E1E5F5] dark:border-[#232A45] shadow-sm p-6 md:col-span-2 space-y-4">
                <h2 className="text-base font-semibold text-[#0B1020] dark:text-[#F5F7FF]">{t('members.activeHeading')}</h2>
                
                {memberError && (
                  <p className="text-xs text-[#EF4444] dark:text-red-300 bg-[#FEE2E2] dark:bg-red-900/30 border border-[#EF4444]/20 dark:border-red-900/40 rounded-lg p-2.5">
                    {memberError}
                  </p>
                )}

                <div className="divide-y divide-[#EEF1FA] dark:divide-[#232A45]">
                  {memberData?.members.map((member) => {
                    const isSelf = member.user.id === data?.user.id;
                    const canEditThisMember = isOwnerOrAdmin && !isSelf && member.role !== 'owner';
                    
                    return (
                      <div key={member.id} className="py-3 flex items-center justify-between gap-4">
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[#0B1020] dark:text-[#F5F7FF] truncate flex items-center gap-1.5">
                            {member.user.name} {isSelf && <span className="text-[10px] font-bold bg-[#F1E9FE] dark:bg-[#1C2340] text-[#6D28D9] dark:text-[#A78BFA] px-1.5 py-0.5 rounded">{t('members.you')}</span>}
                          </div>
                          <div className="text-xs text-[#8A90B5] dark:text-[#A6ADCC] truncate">{member.user.email}</div>
                        </div>

                        <div className="flex items-center gap-2 flex-none">
                          {canEditThisMember ? (
                            <select
                              value={member.role}
                              disabled={busyMemberId === member.id}
                              onChange={(e) => handleRoleChange(member.id, e.target.value)}
                              className="rounded border border-[#E1E5F5] dark:border-[#232A45] px-2 py-1 text-xs text-[#5B6180] dark:text-[#A6ADCC] focus:outline-none"
                            >
                              {memberRoles.map((r) => (
                                <option key={r} value={r}>{r}</option>
                              ))}
                            </select>
                          ) : (
                            <span className="text-xs font-semibold bg-[#F2F4FA] dark:bg-[#1C2340] text-[#5B6180] dark:text-[#A6ADCC] px-2 py-1 rounded">
                              {member.role}
                            </span>
                          )}

                          {canEditThisMember && (
                            <button
                              disabled={busyMemberId === member.id}
                              onClick={() => handleRemoveMember(member.id)}
                              className="text-xs font-semibold text-[#EF4444] dark:text-red-300 hover:underline px-2 py-1 disabled:opacity-50"
                            >
                              {tCommon('delete')}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Invite Form */}
              <div className="bg-white dark:bg-[#151A2B] rounded-xl border border-[#E1E5F5] dark:border-[#232A45] shadow-sm p-6 h-fit space-y-4">
                <h2 className="text-base font-semibold text-[#0B1020] dark:text-[#F5F7FF]">{t('members.inviteHeading')}</h2>
                
                {isOwnerOrAdmin ? (
                  <form onSubmit={handleInviteMember} className="space-y-3">
                    <div>
                      <label className="block text-[11px] font-bold uppercase text-[#5B6180] dark:text-[#A6ADCC] mb-1">
                        {t('members.emailLabel')}
                      </label>
                      <input
                        type="email"
                        required
                        placeholder="user@example.com"
                        value={inviteEmail}
                        onChange={(e) => setInviteEmail(e.target.value)}
                        className="w-full rounded-lg border border-[#E1E5F5] dark:border-[#232A45] p-2 text-sm text-[#0B1020] dark:text-[#F5F7FF] focus:outline-none focus:ring-1 focus:ring-[#7C3AED]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold uppercase text-[#5B6180] dark:text-[#A6ADCC] mb-1">
                        {t('members.roleLabel')}
                      </label>
                      <select
                        value={inviteRole}
                        onChange={(e) => setInviteRole(e.target.value)}
                        className="w-full rounded-lg border border-[#E1E5F5] dark:border-[#232A45] p-2 text-sm text-[#5B6180] dark:text-[#A6ADCC] focus:outline-none"
                      >
                        {inviteRoles.map((r) => (
                          <option key={r} value={r}>{r}</option>
                        ))}
                      </select>
                    </div>

                    <button
                      type="submit"
                      disabled={isInviting}
                      className="w-full py-2.5 rounded-lg bg-[#0B1020] hover:bg-black text-white font-semibold text-xs transition-colors disabled:opacity-60"
                    >
                      {isInviting ? t('members.sending') : t('members.inviteButton')}
                    </button>
                  </form>
                ) : (
                  <p className="text-xs text-[#8A90B5] dark:text-[#A6ADCC]">{t('members.inviteRestricted')}</p>
                )}

                {inviteMessage && (
                  <div className="text-xs bg-[#DCFCE7] dark:bg-emerald-900/30 border border-[#16A34A]/20 dark:border-emerald-900/40 rounded-lg p-3 space-y-2">
                    <p className="text-[#16A34A] dark:text-emerald-300 font-semibold">{inviteMessage.text}</p>
                    {inviteMessage.link && (
                      <input
                        type="text"
                        readOnly
                        value={inviteMessage.link}
                        onClick={(e) => (e.target as HTMLInputElement).select()}
                        className="w-full bg-white dark:bg-[#151A2B] border border-[#E1E5F5] dark:border-[#232A45] rounded p-1 text-[10px] font-mono text-[#5B6180] dark:text-[#A6ADCC]"
                      />
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'security' && (
            <div className="bg-white dark:bg-[#151A2B] rounded-xl border border-[#E1E5F5] dark:border-[#232A45] shadow-sm p-6 max-w-xl space-y-6">
              <div>
                <h2 className="text-base font-semibold text-[#0B1020] dark:text-[#F5F7FF]">{t('security.twoFactorHeading')}</h2>
                <p className="text-sm text-[#5B6180] dark:text-[#A6ADCC] mt-1">
                  {t('security.twoFactorDescription')}
                </p>
              </div>

              {/* Status badge */}
              <div className="flex items-center justify-between p-4 rounded-lg border border-[#E1E5F5] dark:border-[#232A45] bg-[#F7F8FF] dark:bg-[#1C2340]">
                <div className="flex items-center gap-3">
                  <div className={`w-2.5 h-2.5 rounded-full ${twoFactorEnabled ? 'bg-green-50 dark:bg-emerald-900/300' : 'bg-gray-300 dark:bg-slate-600'}`} />
                  <div>
                    <p className="text-sm font-semibold text-[#0B1020] dark:text-[#F5F7FF]">
                      {twoFactorEnabled ? t('security.enabled') : t('security.disabled')}
                    </p>
                    <p className="text-xs text-[#5B6180] dark:text-[#A6ADCC]">
                      {twoFactorEnabled
                        ? t('security.enabledDescription')
                        : t('security.disabledDescription')}
                    </p>
                  </div>
                </div>

                {!twoFactorEnabled && !show2faSetup && (
                  <button
                    onClick={() => { setShow2faSetup(true); setTwoFactorError(null); setTwoFactorSuccess(null); }}
                    className="px-3 py-2 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-semibold text-xs transition-colors"
                  >
                    {t('security.enableButton')}
                  </button>
                )}

                {twoFactorEnabled && !showDisable2fa && (
                  <button
                    onClick={() => { setShowDisable2fa(true); setTwoFactorError(null); setTwoFactorSuccess(null); }}
                    className="px-3 py-2 rounded-lg border border-[#EF4444]/40 dark:border-red-900/40 text-[#EF4444] dark:text-red-300 font-semibold text-xs hover:bg-[#FEE2E2] dark:hover:bg-red-900/30 transition-colors"
                  >
                    {t('security.disableButton')}
                  </button>
                )}
              </div>

              {/* Success message */}
              {twoFactorSuccess && (
                <p className="text-xs text-[#16A34A] dark:text-emerald-300 bg-[#DCFCE7] dark:bg-emerald-900/30 border border-[#16A34A]/20 dark:border-emerald-900/40 rounded-lg p-2.5">
                  ✅ {twoFactorSuccess}
                </p>
              )}

              {/* 2FA Setup wizard */}
              {show2faSetup && !twoFactorEnabled && (
                <div className="border-t border-[#E1E5F5] dark:border-[#232A45] pt-4">
                  <TwoFactorSetup
                    onEnabled={(codes) => {
                      setTwoFactorEnabled(true);
                      setShow2faSetup(false);
                      setTwoFactorSuccess(t('security.enabledSuccess', { count: codes.length }));
                    }}
                    onCancel={() => setShow2faSetup(false)}
                  />
                </div>
              )}

              {/* Disable 2FA confirmation */}
              {showDisable2fa && twoFactorEnabled && (
                <div className="border-t border-[#E1E5F5] dark:border-[#232A45] pt-4 space-y-3">
                  <p className="text-sm text-[#0B1020] dark:text-[#F5F7FF] font-semibold">{t('security.confirmDisableHeading')}</p>
                  <p className="text-xs text-[#5B6180] dark:text-[#A6ADCC]">
                    {t('security.confirmDisableDescription')}
                  </p>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="000000"
                    value={disable2faCode}
                    onChange={(e) => {
                      setDisable2faCode(e.target.value.replace(/\D/g, '').slice(0, 6));
                      setTwoFactorError(null);
                    }}
                    className="w-40 rounded-lg border border-[#E1E5F5] dark:border-[#232A45] p-2.5 text-sm text-[#0B1020] dark:text-[#F5F7FF] text-center font-mono font-bold tracking-widest focus:outline-none focus:ring-2 focus:ring-[#F1E9FE] focus:border-[#7C3AED]"
                  />
                  {twoFactorError && (
                    <p className="text-xs text-[#EF4444] dark:text-red-300 bg-[#FEE2E2] dark:bg-red-900/30 border border-[#EF4444]/20 dark:border-red-900/40 rounded-lg p-2.5">
                      {twoFactorError}
                    </p>
                  )}
                  <div className="flex gap-2">
                    <button
                      onClick={() => { setShowDisable2fa(false); setDisable2faCode(''); setTwoFactorError(null); }}
                      className="px-3 py-2 rounded-lg border border-[#E1E5F5] dark:border-[#232A45] text-[#5B6180] dark:text-[#A6ADCC] font-semibold text-xs hover:bg-[#F2F4FA] dark:hover:bg-[#232A45] transition-colors"
                    >
                      {tCommon('cancel')}
                    </button>
                    <button
                      onClick={handleDisable2fa}
                      disabled={isDisabling2fa || disable2faCode.length !== 6}
                      className="px-3 py-2 rounded-lg bg-[#EF4444] hover:bg-[#C73E43] text-white font-semibold text-xs transition-colors disabled:opacity-60"
                    >
                      {isDisabling2fa ? t('security.disabling') : t('security.disableButton')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'security' && pickActiveWorkspace(data?.workspaces)?.role === 'owner' && (
            <div className="bg-white dark:bg-[#151A2B] rounded-xl border border-[#E1E5F5] dark:border-[#232A45] shadow-sm p-6 max-w-xl space-y-4 mt-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold text-[#0B1020] dark:text-[#F5F7FF]">{t('security.enforceHeading')}</h2>
                  <p className="text-sm text-[#5B6180] dark:text-[#A6ADCC] mt-1">
                    {t('security.enforceDescription')}
                  </p>
                </div>
                <button
                  onClick={() => handleToggleTwoFactorPolicy(!requireTwoFactorForAdmins)}
                  disabled={twoFactorPolicySaving}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-60 ${
                    requireTwoFactorForAdmins ? 'bg-[#7C3AED]' : 'bg-gray-300 dark:bg-slate-600'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      requireTwoFactorForAdmins ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
              {twoFactorPolicyError && (
                <p className="text-xs text-[#EF4444] dark:text-red-300 bg-[#FEE2E2] dark:bg-red-900/30 border border-[#EF4444]/20 dark:border-red-900/40 rounded-lg p-2.5">
                  {twoFactorPolicyError}
                </p>
              )}
            </div>
          )}

          {activeTab === 'security' && (
            <div className="bg-white dark:bg-[#151A2B] rounded-xl border border-[#E1E5F5] dark:border-[#232A45] shadow-sm p-6 max-w-xl space-y-4 mt-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold text-[#0B1020] dark:text-[#F5F7FF]">{t('security.sessionsHeading')}</h2>
                  <p className="text-sm text-[#5B6180] dark:text-[#A6ADCC] mt-1">
                    {t('security.sessionsDescription')}
                  </p>
                </div>
                {sessions && sessions.length > 0 && (
                  <button
                    onClick={handleRevokeAllSessions}
                    disabled={sessionsLoading}
                    className="px-3 py-2 rounded-lg border border-[#EF4444]/40 dark:border-red-900/40 text-[#EF4444] dark:text-red-300 font-semibold text-xs hover:bg-[#FEE2E2] dark:hover:bg-red-900/30 transition-colors disabled:opacity-60"
                  >
                    {t('security.revokeAll')}
                  </button>
                )}
              </div>

              {sessionsError && (
                <p className="text-xs text-[#EF4444] dark:text-red-300 bg-[#FEE2E2] dark:bg-red-900/30 border border-[#EF4444]/20 dark:border-red-900/40 rounded-lg p-2.5">
                  {sessionsError}
                </p>
              )}

              {sessionsLoading && !sessions && (
                <p className="text-sm text-[#5B6180] dark:text-[#A6ADCC]">{t('security.sessionsLoading')}</p>
              )}

              {sessions && sessions.length === 0 && (
                <p className="text-sm text-[#5B6180] dark:text-[#A6ADCC]">{t('security.sessionsEmpty')}</p>
              )}

              {sessions && sessions.length > 0 && (
                <div className="space-y-2">
                  {sessions.map((session) => (
                    <div
                      key={session.id}
                      className="flex items-center justify-between p-3 rounded-lg border border-[#E1E5F5] dark:border-[#232A45] bg-[#F7F8FF] dark:bg-[#1C2340]"
                    >
                      <div>
                        <p className="text-sm font-medium text-[#0B1020] dark:text-[#F5F7FF] truncate max-w-sm">
                          {session.userAgent || t('security.unknownDevice')}
                        </p>
                        <p className="text-xs text-[#5B6180] dark:text-[#A6ADCC]">
                          {session.ipAddress || t('security.unknownIp')} · {t('security.loggedInPrefix')}{' '}
                          {new Date(session.createdAt).toLocaleString(locale)}
                        </p>
                      </div>
                      <button
                        onClick={() => handleRevokeSession(session.id)}
                        disabled={revokingSessionId === session.id}
                        className="px-3 py-1.5 rounded-lg border border-[#E1E5F5] dark:border-[#232A45] text-[#5B6180] dark:text-[#A6ADCC] font-semibold text-xs hover:bg-[#F2F4FA] dark:hover:bg-[#232A45] transition-colors disabled:opacity-60"
                      >
                        {revokingSessionId === session.id ? t('security.revoking') : t('security.revoke')}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'billing' && (
            <div className="bg-white dark:bg-[#151A2B] rounded-xl border border-[#E1E5F5] dark:border-[#232A45] shadow-sm p-6 max-w-xl space-y-6">
              <div>
                <h2 className="text-base font-semibold text-[#0B1020] dark:text-[#F5F7FF]">{t('billing.heading')}</h2>
                <p className="text-sm text-[#5B6180] dark:text-[#A6ADCC] mt-1">
                  {t('billing.description')}
                </p>
              </div>

              {billingError && (
                <p className="text-xs text-[#EF4444] dark:text-red-300 bg-[#FEE2E2] dark:bg-red-900/30 border border-[#EF4444]/20 dark:border-red-900/40 rounded-lg p-2.5">
                  {billingError}
                </p>
              )}

              {!billingStatus && !billingError && (
                <p className="text-sm text-[#5B6180] dark:text-[#A6ADCC]">{t('billing.loading')}</p>
              )}

              {billingStatus && (
                <>
                  <div className="flex items-center justify-between rounded-lg bg-[#F2F4FA] dark:bg-[#1C2340] p-4">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-[#5B6180] dark:text-[#A6ADCC]">{t('billing.currentPlan')}</p>
                      <p className="text-lg font-bold text-[#0B1020] dark:text-[#F5F7FF]">{billingStatus.planName}</p>
                    </div>
                    {billingStatus.billingCycleEnd && (
                      <div className="text-right">
                        <p className="text-xs font-semibold uppercase tracking-wide text-[#5B6180] dark:text-[#A6ADCC]">{t('billing.cycleEnd')}</p>
                        <p className="text-sm text-[#0B1020] dark:text-[#F5F7FF]">
                          {new Date(billingStatus.billingCycleEnd).toLocaleDateString(locale)}
                        </p>
                      </div>
                    )}
                  </div>

                  {billingStatus.paymentMethod && (
                    <p className="text-sm text-[#5B6180] dark:text-[#A6ADCC]">
                      {t('billing.paymentMethod', { brand: billingStatus.paymentMethod.brand.toUpperCase() })}{' '}
                      <span className="font-semibold text-[#0B1020] dark:text-[#F5F7FF]">{billingStatus.paymentMethod.last4}</span>
                    </p>
                  )}

                  {Object.values(billingStatus.usage).some(
                    (u) => u.limit > 0 && u.used / u.limit >= 0.8,
                  ) && (
                    <p className="text-xs text-[#9A6700] dark:text-amber-300 bg-[#FFF8E5] dark:bg-amber-900/30 border border-[#9A6700]/20 dark:border-amber-900/40 rounded-lg p-2.5">
                      {t('billing.nearLimitWarning')}
                    </p>
                  )}

                  <div className="space-y-4">
                    <UsageBar label={t('billing.usage.members')} used={billingStatus.usage.members.used} limit={billingStatus.usage.members.limit} />
                    <UsageBar label={t('billing.usage.socialAccounts')} used={billingStatus.usage.socialAccounts.used} limit={billingStatus.usage.socialAccounts.limit} />
                    <UsageBar label={t('billing.usage.storage')} used={billingStatus.usage.storageMb.used} limit={billingStatus.usage.storageMb.limit} />
                    <UsageBar label={t('billing.usage.aiGenerations')} used={billingStatus.usage.aiGenerations.used} limit={billingStatus.usage.aiGenerations.limit} />
                    <UsageBar label={t('billing.usage.scheduledPosts')} used={billingStatus.usage.scheduledPosts.used} limit={billingStatus.usage.scheduledPosts.limit} />
                  </div>

                  <div className="flex flex-wrap gap-2 pt-2 border-t border-[#EEF1FA] dark:border-[#232A45]">
                    {billingStatus.planCode !== 'pro' && billingStatus.planCode !== 'agency' && (
                      <button
                        onClick={() => handleUpgrade('pro')}
                        disabled={billingActionLoading !== null}
                        className="px-4 py-2 rounded-lg bg-[#7C3AED] text-white text-sm font-semibold disabled:opacity-50"
                      >
                        {billingActionLoading === 'pro' ? t('billing.redirecting') : t('billing.upgradePro')}
                      </button>
                    )}
                    {billingStatus.planCode !== 'agency' && (
                      <button
                        onClick={() => handleUpgrade('agency')}
                        disabled={billingActionLoading !== null}
                        className="px-4 py-2 rounded-lg bg-[#0B1020] text-white text-sm font-semibold disabled:opacity-50"
                      >
                        {billingActionLoading === 'agency' ? t('billing.redirecting') : t('billing.upgradeAgency')}
                      </button>
                    )}
                    {billingStatus.planCode !== 'free' && (
                      <button
                        onClick={handleManageBilling}
                        disabled={billingActionLoading !== null}
                        className="px-4 py-2 rounded-lg border border-[#E1E5F5] dark:border-[#232A45] text-[#0B1020] dark:text-[#F5F7FF] text-sm font-semibold disabled:opacity-50"
                      >
                        {billingActionLoading === 'portal' ? t('billing.redirecting') : t('billing.manageBilling')}
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          {activeTab === 'danger' && (
            <div className="space-y-6 max-w-xl">
              <div className="bg-white dark:bg-[#151A2B] rounded-xl border border-[#EF4444]/30 dark:border-red-900/40 shadow-sm p-6 space-y-4">
                <h2 className="text-base font-semibold text-[#EF4444] dark:text-red-300">{t('danger.heading')}</h2>
                <p className="text-sm text-[#5B6180] dark:text-[#A6ADCC]">
                  {t('danger.workspaceDescription')}
                </p>
                <div className="pt-2 border-t border-[#EEF1FA] dark:border-[#232A45]">
                  <button
                    type="button"
                    disabled
                    className="px-4 py-2.5 rounded-lg bg-[#EF4444] opacity-50 cursor-not-allowed text-white font-semibold text-sm"
                  >
                    {t('danger.deleteWorkspaceButton')}
                  </button>
                </div>
              </div>

              <div className="bg-white dark:bg-[#151A2B] rounded-xl border border-[#EF4444]/30 dark:border-red-900/40 shadow-sm p-6 space-y-4">
                <h2 className="text-base font-semibold text-[#EF4444] dark:text-red-300">{t('danger.deleteAccountHeading')}</h2>
                <p className="text-sm text-[#5B6180] dark:text-[#A6ADCC]">
                  {t('danger.deleteAccountDescription')}
                </p>
                <form onSubmit={handleDeleteAccount} className="space-y-3 pt-2 border-t border-[#EEF1FA] dark:border-[#232A45]">
                  <label className="block text-sm font-medium text-[#0B1020] dark:text-[#F5F7FF]">
                    {t('danger.confirmPassword')}
                    <input
                      type="password"
                      value={deleteAccountPassword}
                      onChange={(e) => setDeleteAccountPassword(e.target.value)}
                      placeholder={t('danger.passwordPlaceholder')}
                      required
                      className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </label>
                  {deleteAccountError && (
                    <p className="text-sm text-[#EF4444] dark:text-red-300">{deleteAccountError}</p>
                  )}
                  <button
                    type="submit"
                    disabled={deletingAccount || !deleteAccountPassword}
                    className="px-4 py-2.5 rounded-lg bg-[#EF4444] text-white font-semibold text-sm disabled:opacity-50"
                  >
                    {deletingAccount ? t('danger.deleting') : t('danger.deleteAccountButton')}
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function UsageBar({ label, used, limit }: { label: string; used: number; limit: number }) {
  const pct = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  const isNearLimit = pct >= 90;

  return (
    <div>
      <div className="flex items-center justify-between text-sm mb-1.5">
        <span className="font-medium text-[#0B1020] dark:text-[#F5F7FF]">{label}</span>
        <span className={`text-xs font-semibold ${isNearLimit ? 'text-[#EF4444] dark:text-red-300' : 'text-[#5B6180] dark:text-[#A6ADCC]'}`}>
          {used} / {limit}
        </span>
      </div>
      <div className="h-2 w-full rounded-full bg-[#E1E5F5] dark:bg-[#1C2340] overflow-hidden">
        <div
          className={`h-full rounded-full transition-all ${isNearLimit ? 'bg-[#EF4444]' : 'bg-[#7C3AED]'}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
