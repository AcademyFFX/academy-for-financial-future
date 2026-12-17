"use client";

import { useRouter } from "next/navigation";
import {
  Activity,
  Award,
  BarChart3,
  BookOpenCheck,
  Brain,
  CalendarClock,
  ChartCandlestick,
  CheckCircle2,
  CircleDollarSign,
  ClipboardCheck,
  GraduationCap,
  HeartPulse,
  LineChart,
  Mic,
  Network,
  Radio,
  ShieldCheck,
  Sprout,
  Star,
  Smartphone,
  TrendingUp,
  Trophy,
  Tv,
  Users
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { AdminRouteAudit } from "@/components/admin-route-audit";
import { PageHeader } from "@/components/page-header";
import { Section, SectionInner } from "@/components/section";
import { getClientAdminStatus } from "@/lib/admin-client";
import { createClient } from "@/lib/supabase";

type DbRow = Record<string, unknown>;
type QueryResult = { table: string; data: DbRow[]; error?: string };
type Metric = {
  label: string;
  value: string;
  detail: string;
  icon: ReactNode;
  accent: string;
};

const adminEmail = "acafffx@gmail.com";

const tables = [
  "students",
  "enrollments",
  "courses",
  "lessons",
  "lesson_progress",
  "assignments",
  "homework_submissions",
  "exams",
  "certificates",
  "digital_certificates",
  "certifications",
  "simulator_accounts",
  "simulator_attempts",
  "social_posts",
  "social_post_replies",
  "social_post_likes",
  "tv_broadcasts",
  "tv_subscriptions",
  "tv_viewership_events",
  "student_memberships",
  "billing_history",
  "student_messages",
  "zoom_class_sessions",
  "zoom_attendance",
  "live_trading_rooms",
  "live_market_commentary",
  "live_room_messages",
  "live_trade_ideas",
  "research_publications",
  "research_submissions",
  "research_analyst_profiles",
  "research_citations",
  "event_calendar",
  "event_registrations",
  "event_speakers",
  "event_sponsors",
  "event_certificates",
  "event_video_archive",
  "campus_directory",
  "campus_franchise_applications",
  "campus_revenue_reports",
  "campus_territories",
  "endowment_donors",
  "endowment_scholarship_funds",
  "endowment_investment_portfolio",
  "endowment_research_grant_allocations",
  "foundation_programs",
  "foundation_humanitarian_campaigns",
  "foundation_grant_distributions",
  "foundation_impact_reports",
  "civic_programs",
  "civic_service_hours",
  "civic_student_journals",
  "civic_policy_forums",
  "civic_research_publications",
  "civic_outreach_projects",
  "civic_ethics_certifications",
  "civic_leadership_exams",
  "voice_coach_conversations",
  "voice_coach_usage_events",
  "chart_analyst_reports",
  "chart_analyst_usage_events",
  "trading_floor_sessions",
  "trading_floor_messages",
  "trade_ideas",
  "market_commentary",
  "student_watchlists",
  "daily_bias_reports",
  "leaderboard_scores",
  "university_colleges",
  "university_programs",
  "university_transcripts",
  "university_degrees",
  "student_degree_progress",
  "university_honors",
  "global_regional_directors",
  "global_country_directors",
  "global_campus_directory",
  "global_student_recruitment",
  "global_franchise_applications",
  "global_partner_universities",
  "global_language_localization",
  "global_international_events",
  "global_certification_standards",
  "global_instructor_registry",
  "global_campus_performance",
  "aff_identity_profiles",
  "aff_passports",
  "aff_achievements",
  "aff_mentor_network",
  "aff_knowledge_graph",
  "aff_legacy_vault",
  "aff_os_activity",
  "civilization_pillars",
  "civilization_index_scores",
  "global_citizenship_records",
  "community_projects",
  "public_policy_forums",
  "civilization_library",
  "global_leadership_programs",
  "civilization_impact_metrics",
  "flourishing_programs",
  "peace_initiatives",
  "prosperity_projects",
  "human_development_tracks",
  "leadership_fellowships",
  "global_service_campaigns",
  "flourishing_reports",
  "flourishing_impact_metrics",
  "student_missions",
  "student_streaks",
  "student_badges",
  "student_journal",
  "student_recommendations",
  "student_mentors",
  "student_goals",
  "mobile_devices",
  "mobile_notifications",
  "mobile_sessions",
  "mobile_downloads",
  "mobile_activity",
  "aff_alumni",
  "alumni_chapters",
  "alumni_groups",
  "alumni_mentors",
  "alumni_employers",
  "alumni_events",
  "alumni_donations",
  "alumni_awards",
  "alumni_success_stories",
  "aff_books",
  "aff_authors",
  "aff_publications",
  "aff_research_papers",
  "aff_journals",
  "aff_articles",
  "aff_media_library",
  "aff_podcasts",
  "aff_editorial_reviews",
  "aff_copyright_registry",
  "aff_substack_archive",
  "economic_events",
  "central_bank_reports",
  "inflation_reports",
  "currency_reports",
  "global_risk_reports",
  "geopolitical_reports",
  "economic_forecasts",
  "research_downloads",
  "investment_portfolios",
  "portfolio_holdings",
  "asset_allocations",
  "risk_reports",
  "investment_committees",
  "research_memos",
  "student_funds",
  "wealth_management_profiles",
  "hedge_fund_strategies",
  "constitutional_courses",
  "leadership_programs",
  "public_policy_cases",
  "nation_building_projects",
  "community_service_records",
  "leadership_certifications",
  "civic_publications",
  "governance_metrics",
  "think_tank_reports",
  "policy_briefs",
  "research_fellows",
  "research_grants",
  "future_scenarios",
  "foresight_studies",
  "policy_impact_metrics",
  "think_tank_publications"
];

function value(row: DbRow, keys: string[], fallback = "") {
  for (const key of keys) {
    const current = row[key];
    if (current !== null && current !== undefined && String(current).trim().length > 0) {
      return String(current);
    }
  }
  return fallback;
}

function numberValue(row: DbRow, keys: string[], fallback = 0) {
  const parsed = Number(value(row, keys));
  return Number.isFinite(parsed) ? parsed : fallback;
}

function percent(part: number, total: number) {
  if (!total) return 0;
  return Math.round((part / total) * 100);
}

function money(value: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(value);
}

function dateWithinDays(raw: string, days: number) {
  if (!raw) return false;
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return false;
  return Date.now() - date.getTime() <= days * 24 * 60 * 60 * 1000;
}

function uniqueCount(rows: DbRow[], keys: string[]) {
  return new Set(rows.map((row) => value(row, keys)).filter(Boolean)).size;
}

export default function ExecutiveCommandCenterPage() {
  const router = useRouter();
  const [authorized, setAuthorized] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("Loading executive intelligence...");
  const [datasets, setDatasets] = useState<Record<string, DbRow[]>>({});
  const [tableErrors, setTableErrors] = useState<string[]>([]);
  const [unavailableTables, setUnavailableTables] = useState<string[]>([]);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);

    try {
      const supabase = createClient();
      const {
        data: { user }
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace("/login");
        return;
      }

      if (!(await getClientAdminStatus())) {
        setAuthorized(false);
        setMessage("Executive analytics are restricted to active aff_admin_users administrators.");
        return;
      }

      setAuthorized(true);

      const results = await Promise.all(
        tables.map(async (table): Promise<QueryResult> => {
          const { data, error } = await supabase.from(table).select("*").limit(1000);
          return {
            table,
            data: (data ?? []) as DbRow[],
            error: error?.message
          };
        })
      );

      setDatasets(Object.fromEntries(results.map((result) => [result.table, result.data])));
      setTableErrors(results.filter((result) => result.error).map((result) => `${result.table}: ${result.error}`));
      setUnavailableTables(results.filter((result) => result.error).map((result) => result.table));
      setMessage("Executive Command Center synchronized with live academy data.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to load executive analytics.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadAnalytics();
    const timer = window.setInterval(loadAnalytics, 60_000);
    return () => window.clearInterval(timer);
  }, [loadAnalytics]);

  const analytics = useMemo(() => {
    const students = datasets.students ?? [];
    const enrollments = datasets.enrollments ?? [];
    const courses = datasets.courses ?? [];
    const lessons = datasets.lessons ?? [];
    const progress = datasets.lesson_progress ?? [];
    const assignments = datasets.assignments ?? [];
    const homeworkSubmissions = datasets.homework_submissions ?? [];
    const exams = datasets.exams ?? [];
    const certificates = datasets.certificates ?? [];
    const digitalCertificates = datasets.digital_certificates ?? [];
    const certifications = datasets.certifications ?? [];
    const simulatorAccounts = datasets.simulator_accounts ?? [];
    const simulatorAttempts = datasets.simulator_attempts ?? [];
    const socialPosts = datasets.social_posts ?? [];
    const socialReplies = datasets.social_post_replies ?? [];
    const socialLikes = datasets.social_post_likes ?? [];
    const broadcasts = datasets.tv_broadcasts ?? [];
    const tvSubscriptions = datasets.tv_subscriptions ?? [];
    const tvViewership = datasets.tv_viewership_events ?? [];
    const memberships = datasets.student_memberships ?? [];
    const billingHistory = datasets.billing_history ?? [];
    const messages = datasets.student_messages ?? [];
    const zoomSessions = datasets.zoom_class_sessions ?? [];
    const zoomAttendance = datasets.zoom_attendance ?? [];
    const liveTradingRooms = datasets.live_trading_rooms ?? [];
    const commentary = datasets.live_market_commentary ?? [];
    const liveMessages = datasets.live_room_messages ?? [];
    const tradeIdeas = datasets.live_trade_ideas ?? [];
    const researchPublications = datasets.research_publications ?? [];
    const researchSubmissions = datasets.research_submissions ?? [];
    const researchAnalysts = datasets.research_analyst_profiles ?? [];
    const researchCitations = datasets.research_citations ?? [];
    const eventCalendar = datasets.event_calendar ?? [];
    const eventRegistrations = datasets.event_registrations ?? [];
    const eventSpeakers = datasets.event_speakers ?? [];
    const eventSponsors = datasets.event_sponsors ?? [];
    const eventCertificates = datasets.event_certificates ?? [];
    const eventVideos = datasets.event_video_archive ?? [];
    const campusDirectory = datasets.campus_directory ?? [];
    const campusApplications = datasets.campus_franchise_applications ?? [];
    const campusRevenue = datasets.campus_revenue_reports ?? [];
    const campusTerritories = datasets.campus_territories ?? [];
    const endowmentDonors = datasets.endowment_donors ?? [];
    const scholarshipFunds = datasets.endowment_scholarship_funds ?? [];
    const endowmentPortfolio = datasets.endowment_investment_portfolio ?? [];
    const researchGrantAllocations = datasets.endowment_research_grant_allocations ?? [];
    const foundationPrograms = datasets.foundation_programs ?? [];
    const foundationCampaigns = datasets.foundation_humanitarian_campaigns ?? [];
    const foundationGrants = datasets.foundation_grant_distributions ?? [];
    const foundationReports = datasets.foundation_impact_reports ?? [];
    const civicPrograms = datasets.civic_programs ?? [];
    const civicServiceHours = datasets.civic_service_hours ?? [];
    const civicJournals = datasets.civic_student_journals ?? [];
    const civicForums = datasets.civic_policy_forums ?? [];
    const civicPublications = datasets.civic_research_publications ?? [];
    const civicOutreach = datasets.civic_outreach_projects ?? [];
    const civicCertifications = datasets.civic_ethics_certifications ?? [];
    const civicExams = datasets.civic_leadership_exams ?? [];
    const voiceCoachConversations = datasets.voice_coach_conversations ?? [];
    const voiceCoachUsage = datasets.voice_coach_usage_events ?? [];
    const chartAnalystReports = datasets.chart_analyst_reports ?? [];
    const chartAnalystUsage = datasets.chart_analyst_usage_events ?? [];
    const tradingFloorSessions = datasets.trading_floor_sessions ?? [];
    const tradingFloorMessages = datasets.trading_floor_messages ?? [];
    const tradingFloorTradeIdeas = datasets.trade_ideas ?? [];
    const tradingFloorCommentary = datasets.market_commentary ?? [];
    const studentWatchlists = datasets.student_watchlists ?? [];
    const dailyBiasReports = datasets.daily_bias_reports ?? [];
    const leaderboardScores = datasets.leaderboard_scores ?? [];
    const universityColleges = datasets.university_colleges ?? [];
    const universityPrograms = datasets.university_programs ?? [];
    const universityTranscripts = datasets.university_transcripts ?? [];
    const universityDegrees = datasets.university_degrees ?? [];
    const universityProgress = datasets.student_degree_progress ?? [];
    const universityHonors = datasets.university_honors ?? [];
    const globalRegionalDirectors = datasets.global_regional_directors ?? [];
    const globalCountryDirectors = datasets.global_country_directors ?? [];
    const globalCampuses = datasets.global_campus_directory ?? [];
    const globalRecruitment = datasets.global_student_recruitment ?? [];
    const globalFranchises = datasets.global_franchise_applications ?? [];
    const globalPartners = datasets.global_partner_universities ?? [];
    const globalLanguages = datasets.global_language_localization ?? [];
    const globalEvents = datasets.global_international_events ?? [];
    const globalStandards = datasets.global_certification_standards ?? [];
    const globalInstructors = datasets.global_instructor_registry ?? [];
    const globalPerformance = datasets.global_campus_performance ?? [];
    const affIdentities = datasets.aff_identity_profiles ?? [];
    const affPassports = datasets.aff_passports ?? [];
    const affAchievements = datasets.aff_achievements ?? [];
    const affMentors = datasets.aff_mentor_network ?? [];
    const affKnowledgeGraph = datasets.aff_knowledge_graph ?? [];
    const affLegacyVault = datasets.aff_legacy_vault ?? [];
    const affOSActivity = datasets.aff_os_activity ?? [];
    const civilizationPillars = datasets.civilization_pillars ?? [];
    const civilizationIndex = datasets.civilization_index_scores ?? [];
    const citizenshipRecords = datasets.global_citizenship_records ?? [];
    const communityProjects = datasets.community_projects ?? [];
    const publicPolicyForums = datasets.public_policy_forums ?? [];
    const civilizationLibrary = datasets.civilization_library ?? [];
    const globalLeadershipPrograms = datasets.global_leadership_programs ?? [];
    const civilizationImpact = datasets.civilization_impact_metrics ?? [];
    const flourishingPrograms = datasets.flourishing_programs ?? [];
    const peaceInitiatives = datasets.peace_initiatives ?? [];
    const prosperityProjects = datasets.prosperity_projects ?? [];
    const humanDevelopmentTracks = datasets.human_development_tracks ?? [];
    const leadershipFellowships = datasets.leadership_fellowships ?? [];
    const globalServiceCampaigns = datasets.global_service_campaigns ?? [];
    const flourishingReports = datasets.flourishing_reports ?? [];
    const flourishingImpact = datasets.flourishing_impact_metrics ?? [];
    const studentMissions = datasets.student_missions ?? [];
    const studentStreaks = datasets.student_streaks ?? [];
    const studentBadges = datasets.student_badges ?? [];
    const studentJournal = datasets.student_journal ?? [];
    const studentRecommendations = datasets.student_recommendations ?? [];
    const studentMentors = datasets.student_mentors ?? [];
    const studentGoals = datasets.student_goals ?? [];
    const mobileDevices = datasets.mobile_devices ?? [];
    const mobileNotifications = datasets.mobile_notifications ?? [];
    const mobileSessions = datasets.mobile_sessions ?? [];
    const mobileDownloads = datasets.mobile_downloads ?? [];
    const mobileActivity = datasets.mobile_activity ?? [];
    const alumni = datasets.aff_alumni ?? [];
    const alumniChapters = datasets.alumni_chapters ?? [];
    const alumniGroups = datasets.alumni_groups ?? [];
    const alumniMentors = datasets.alumni_mentors ?? [];
    const alumniEmployers = datasets.alumni_employers ?? [];
    const alumniEvents = datasets.alumni_events ?? [];
    const alumniDonations = datasets.alumni_donations ?? [];
    const alumniAwards = datasets.alumni_awards ?? [];
    const alumniStories = datasets.alumni_success_stories ?? [];
    const affBooks = datasets.aff_books ?? [];
    const affAuthors = datasets.aff_authors ?? [];
    const affPublications = datasets.aff_publications ?? [];
    const affResearchPapers = datasets.aff_research_papers ?? [];
    const affJournals = datasets.aff_journals ?? [];
    const affArticles = datasets.aff_articles ?? [];
    const affMediaLibrary = datasets.aff_media_library ?? [];
    const affPodcasts = datasets.aff_podcasts ?? [];
    const affEditorialReviews = datasets.aff_editorial_reviews ?? [];
    const affCopyrightRegistry = datasets.aff_copyright_registry ?? [];
    const affSubstackArchive = datasets.aff_substack_archive ?? [];
    const economicEvents = datasets.economic_events ?? [];
    const centralBankReports = datasets.central_bank_reports ?? [];
    const inflationReports = datasets.inflation_reports ?? [];
    const currencyReports = datasets.currency_reports ?? [];
    const globalRiskReports = datasets.global_risk_reports ?? [];
    const geopoliticalReports = datasets.geopolitical_reports ?? [];
    const economicForecasts = datasets.economic_forecasts ?? [];
    const researchDownloads = datasets.research_downloads ?? [];
    const investmentPortfolios = datasets.investment_portfolios ?? [];
    const portfolioHoldings = datasets.portfolio_holdings ?? [];
    const assetAllocations = datasets.asset_allocations ?? [];
    const investmentRiskReports = datasets.risk_reports ?? [];
    const investmentCommittees = datasets.investment_committees ?? [];
    const investmentResearchMemos = datasets.research_memos ?? [];
    const studentFunds = datasets.student_funds ?? [];
    const wealthProfiles = datasets.wealth_management_profiles ?? [];
    const hedgeFundStrategies = datasets.hedge_fund_strategies ?? [];
    const constitutionalCourses = datasets.constitutional_courses ?? [];
    const governanceLeadershipPrograms = datasets.leadership_programs ?? [];
    const publicPolicyCases = datasets.public_policy_cases ?? [];
    const nationBuildingProjects = datasets.nation_building_projects ?? [];
    const communityServiceRecords = datasets.community_service_records ?? [];
    const leadershipCertifications = datasets.leadership_certifications ?? [];
    const governancePublicationsRows = datasets.civic_publications ?? [];
    const governanceMetrics = datasets.governance_metrics ?? [];
    const thinkTankReports = datasets.think_tank_reports ?? [];
    const policyBriefs = datasets.policy_briefs ?? [];
    const researchFellows = datasets.research_fellows ?? [];
    const thinkTankResearchGrants = datasets.research_grants ?? [];
    const futureScenarios = datasets.future_scenarios ?? [];
    const foresightStudies = datasets.foresight_studies ?? [];
    const policyImpactMetrics = datasets.policy_impact_metrics ?? [];
    const thinkTankPublications = datasets.think_tank_publications ?? [];

    const totalStudents = students.length;
    const activeStudents = students.filter((row) => value(row, ["status"]).trim().toLowerCase() === "active").length;
    const activeMemberships = memberships.filter((row) => ["active", "active membership"].includes(value(row, ["membership_status"]).trim().toLowerCase())).length;
    const certifiedStudentIds = new Set(
      [...certificates, ...digitalCertificates]
        .map((row) => value(row, ["student_id"]))
        .filter(Boolean)
    );
    const newStudents30 = students.filter((row) => dateWithinDays(value(row, ["enrollment_date", "created_at"]), 30)).length;
    const publishedLessons = lessons.filter((row) => {
      const status = value(row, ["publication_status"]);
      return !status || status.trim().toLowerCase() === "published";
    });
    const activeEnrollments = enrollments.filter((row) => value(row, ["enrollment_status", "status"]).trim().toLowerCase() === "active");
    const studentAuthIds = new Map(students.map((row) => [value(row, ["id"]), value(row, ["auth_user_id"])]));
    const enrollmentKeys = new Set(activeEnrollments.map((row) => `${studentAuthIds.get(value(row, ["student_id"])) ?? ""}:${value(row, ["course_id"])}`));
    const publishedLessonKeys = new Set(publishedLessons.map((row) => `${value(row, ["course_id"])}:${value(row, ["id"])}`));
    const completedProgress = progress.filter((row) => {
      const courseId = value(row, ["course_id"]);
      return Boolean(value(row, ["completed_at"])) && enrollmentKeys.has(`${value(row, ["student_id"])}:${courseId}`) && publishedLessonKeys.has(`${courseId}:${value(row, ["lesson_id"])}`);
    });
    const totalLessonSeats = activeEnrollments.reduce((total, enrollment) => {
      const courseId = value(enrollment, ["course_id"]);
      return total + publishedLessons.filter((lesson) => value(lesson, ["course_id"]) === courseId).length;
    }, 0);
    const completionRate = percent(completedProgress.length, totalLessonSeats);
    const examPasses = exams.filter((row) => value(row, ["result", "status"]).toLowerCase() === "pass" || value(row, ["passed"]) === "true" || numberValue(row, ["score"]) >= numberValue(row, ["passing_score"], 80)).length;
    const examAverage = exams.length ? Math.round(exams.reduce((total, row) => total + numberValue(row, ["score"]), 0) / exams.length) : 0;
    const gradedAssignments = assignments.filter((row) => value(row, ["status"]).toLowerCase() !== "submitted" || row.grade !== null && row.grade !== undefined);
    const approvedAssignments = assignments.filter((row) => value(row, ["status"]).toLowerCase() === "approved").length;
    const averageGrade = gradedAssignments.length ? Math.round(gradedAssignments.reduce((total, row) => total + numberValue(row, ["grade"]), 0) / gradedAssignments.length) : 0;
    const simulatorPoints = simulatorAccounts.reduce((total, row) => total + numberValue(row, ["total_points"]), 0);
    const simulatorAvgPoints = simulatorAccounts.length ? Math.round(simulatorPoints / simulatorAccounts.length) : 0;
    const communityActions = socialPosts.length + socialReplies.length + socialLikes.length + liveMessages.length + tradeIdeas.length;
    const tvViews = tvViewership.length;
    const tvUniqueViewers = uniqueCount(tvViewership, ["student_id"]);
    const revenue = billingHistory.reduce((total, row) => total + numberValue(row, ["amount"]), 0);
    const instructorActions =
      broadcasts.filter((row) => value(row, ["created_by", "host_name"]).length > 0).length +
      messages.filter((row) => value(row, ["sender_email"]) === adminEmail).length +
      zoomSessions.length +
      commentary.length +
      assignments.filter((row) => value(row, ["reviewed_by"]).length > 0).length;

    const courseCompletion = courses.map((course) => {
      const courseId = value(course, ["id"]);
      const courseLessons = publishedLessons.filter((lesson) => value(lesson, ["course_id"]) === courseId);
      const courseEnrollments = activeEnrollments.filter((enrollment) => value(enrollment, ["course_id"]) === courseId);
      const enrolledAuthIds = new Set(courseEnrollments.map((enrollment) => studentAuthIds.get(value(enrollment, ["student_id"]))).filter(Boolean));
      const courseProgress = completedProgress.filter((row) => value(row, ["course_id"]) === courseId && enrolledAuthIds.has(value(row, ["student_id"])));
      const courseLessonSeats = courseEnrollments.length * courseLessons.length;
      return {
        name: value(course, ["course_name", "title"], "Academy Course"),
        completed: courseProgress.length,
        total: courseLessonSeats,
        rate: percent(courseProgress.length, courseLessonSeats)
      };
    });

    const revenueByPlan = memberships.reduce<Record<string, number>>((accumulator, row) => {
      const plan = value(row, ["active_membership_plan", "membership_plan"], "Unassigned");
      accumulator[plan] = (accumulator[plan] ?? 0) + 1;
      return accumulator;
    }, {});

    const recentActivity = [
      ...students.map((row) => ({ type: "Enrollment", label: value(row, ["full_name", "name", "email"], "New student"), date: value(row, ["enrollment_date", "created_at"]) })),
      ...certificates.map((row) => ({ type: "Certificate", label: value(row, ["student_name", "certificate_number"], "Certificate issued"), date: value(row, ["issue_date", "created_at"]) })),
      ...digitalCertificates.map((row) => ({ type: "Digital Certificate", label: value(row, ["student_name", "certificate_number"], "Digital certificate issued"), date: value(row, ["issue_date"]) })),
      ...certifications.map((row) => ({ type: "Certification", label: value(row, ["student_name", "certification_title", "course_name"], "Certification record"), date: value(row, ["issued_at", "created_at"]) })),
      ...assignments.map((row) => ({ type: "Assignment", label: value(row, ["title", "assignment_title"], "Assignment submitted"), date: value(row, ["submission_date", "created_at"]) })),
      ...homeworkSubmissions.map((row) => ({ type: "Homework", label: value(row, ["title"], "Homework submitted"), date: value(row, ["graded_at", "created_at"]) })),
      ...exams.map((row) => ({ type: "Exam", label: `${value(row, ["exam_title"], "Exam")} - ${numberValue(row, ["score"])}%`, date: value(row, ["submitted_at", "created_at"]) })),
      ...tvViewership.map((row) => ({ type: "TV View", label: `Broadcast ${value(row, ["broadcast_id"], "viewed")}`, date: value(row, ["watched_at", "created_at"]) })),
      ...civicJournals.map((row) => ({ type: "Leadership Journal", label: value(row, ["journal_title"], "Civic journal submitted"), date: value(row, ["created_at"]) })),
      ...civicExams.map((row) => ({ type: "Civic Exam", label: `${value(row, ["exam_title"], "Leadership exam")} - ${value(row, ["result"], "In Progress")}`, date: value(row, ["submitted_at"]) })),
      ...voiceCoachUsage.map((row) => ({ type: "Voice Coach", label: value(row, ["coach_mode"], "Voice coaching session"), date: value(row, ["created_at"]) })),
      ...chartAnalystReports.map((row) => ({ type: "Chart Analyst", label: `${value(row, ["platform"], "Chart")} - ${row.analysis_status === "checklist_only" ? "Checklist only" : "Legacy unverified"}`, date: value(row, ["created_at"]) })),
      ...tradingFloorTradeIdeas.map((row) => ({ type: "Trading Floor", label: `${value(row, ["pair"], "Idea")} ${value(row, ["direction"], "")}`, date: value(row, ["created_at"]) })),
      ...universityTranscripts.map((row) => ({ type: "University Transcript", label: value(row, ["course_title"], "Academic record"), date: value(row, ["created_at", "completed_at"]) })),
      ...globalRecruitment.map((row) => ({ type: "Global Recruitment", label: `${value(row, ["country"], "International")} - ${value(row, ["program_interest"], "AFF Program")}`, date: value(row, ["created_at"]) })),
      ...affOSActivity.map((row) => ({ type: "AFF OS", label: value(row, ["activity_summary"], "Operating system activity"), date: value(row, ["created_at"]) })),
      ...communityProjects.map((row) => ({ type: "Digital Civilization", label: value(row, ["project_title"], "Community project"), date: value(row, ["created_at"]) })),
      ...globalServiceCampaigns.map((row) => ({ type: "Human Flourishing", label: value(row, ["campaign_name"], "Global service campaign"), date: value(row, ["created_at"]) })),
      ...studentMissions.map((row) => ({ type: "Student Mission", label: value(row, ["mission_title"], "Mission assigned"), date: value(row, ["completed_at", "created_at"]) })),
      ...studentJournal.map((row) => ({ type: "Student Journal", label: value(row, ["journal_title"], "Reflection saved"), date: value(row, ["created_at"]) })),
      ...mobileActivity.map((row) => ({ type: "Mobile Super App", label: value(row, ["activity_label", "activity_type"], "Mobile activity"), date: value(row, ["created_at"]) })),
      ...alumni.map((row) => ({ type: "Alumni Network", label: value(row, ["full_name"], "Alumni profile"), date: value(row, ["created_at"]) })),
      ...alumniDonations.map((row) => ({ type: "Alumni Donation", label: value(row, ["donor_name", "campaign_name"], "Alumni contribution"), date: value(row, ["created_at"]) })),
      ...affEditorialReviews.map((row) => ({ type: "Publishing House", label: value(row, ["submission_title"], "Editorial submission"), date: value(row, ["created_at"]) })),
      ...economicEvents.map((row) => ({ type: "Economic Event", label: value(row, ["event_name"], "Economic calendar event"), date: value(row, ["event_time", "created_at"]) })),
      ...economicForecasts.map((row) => ({ type: "Economic Forecast", label: value(row, ["forecast_title"], "Forecast published"), date: value(row, ["forecast_date", "created_at"]) })),
      ...investmentCommittees.map((row) => ({ type: "Investment Committee", label: value(row, ["committee_title"], "Committee activity"), date: value(row, ["meeting_date", "created_at"]) })),
      ...studentFunds.map((row) => ({ type: "Student Fund", label: value(row, ["fund_name"], "Student fund"), date: value(row, ["updated_at", "created_at"]) })),
      ...leadershipCertifications.map((row) => ({ type: "Governance Certification", label: value(row, ["certification_title"], "Leadership certification"), date: value(row, ["issued_at", "created_at"]) })),
      ...publicPolicyCases.map((row) => ({ type: "Governance Simulation", label: value(row, ["case_title"], "Public policy case"), date: value(row, ["created_at"]) })),
      ...thinkTankReports.map((row) => ({ type: "Think Tank Report", label: value(row, ["report_title"], "Strategic report"), date: value(row, ["published_at", "created_at"]) })),
      ...policyBriefs.map((row) => ({ type: "Policy Brief", label: value(row, ["brief_title"], "Policy brief"), date: value(row, ["published_at", "created_at"]) }))
    ]
      .filter((item) => item.date)
      .sort((left, right) => new Date(right.date).getTime() - new Date(left.date).getTime())
      .slice(0, 8);

    return {
      totalStudents,
      activeStudents,
      newStudents30,
      courses: courses.length,
      lessons: lessons.length,
      completionRate,
      progressRows: completedProgress.length,
      exams: exams.length,
      examPassRate: percent(examPasses, exams.length),
      examAverage,
      certificates: certificates.length + digitalCertificates.length,
      certifiedStudents: certifiedStudentIds.size,
      certificateRate: percent(certifiedStudentIds.size, totalStudents),
      assignments: assignments.length + homeworkSubmissions.length,
      gradedAssignments: gradedAssignments.length + homeworkSubmissions.filter((row) => row.score !== null && row.score !== undefined).length,
      approvedAssignments: approvedAssignments + homeworkSubmissions.filter((row) => value(row, ["status"]) === "Approved").length,
      averageGrade,
      simulatorAttempts: simulatorAttempts.length,
      simulatorAvgPoints,
      simulatorCredits: simulatorAccounts.reduce((total, row) => total + numberValue(row, ["certification_credits"]), 0),
      communityActions,
      socialPosts: socialPosts.length,
      tvBroadcasts: broadcasts.length,
      tvLive: broadcasts.filter((row) => value(row, ["status"]) === "Live").length,
      tvViews,
      tvUniqueViewers,
      tvSubscriptions: tvSubscriptions.length,
      memberships: memberships.length,
      activeMemberships,
      activeMembershipRate: percent(activeMemberships, Math.max(memberships.length, 1)),
      revenue,
      instructorActions,
      researchPublications: researchPublications.length,
      researchSubmissions: researchSubmissions.length,
      researchAnalysts: researchAnalysts.length,
      researchCitations: researchCitations.length,
      researchDownloads: researchPublications.filter((row) => value(row, ["pdf_url"]).length > 0).length,
      events: eventCalendar.length,
      eventRegistrations: eventRegistrations.length,
      eventSpeakers: eventSpeakers.length,
      eventSponsors: eventSponsors.length,
      eventCertificates: eventCertificates.length,
      eventVideos: eventVideos.length,
      campuses: campusDirectory.length,
      campusApplications: campusApplications.length,
      campusRevenue: campusRevenue.reduce((total, row) => total + numberValue(row, ["gross_revenue"]), 0),
      campusTerritories: campusTerritories.length,
      endowmentDonors: endowmentDonors.length,
      endowmentValue: endowmentPortfolio.reduce((total, row) => total + numberValue(row, ["current_value"]), 0),
      scholarshipFunds: scholarshipFunds.reduce((total, row) => total + numberValue(row, ["fund_balance"]), 0),
      researchGrantAllocations: researchGrantAllocations.length,
      foundationPrograms: foundationPrograms.length,
      foundationBeneficiaries: foundationPrograms.reduce((total, row) => total + numberValue(row, ["beneficiaries_count"]), 0),
      foundationGrants: foundationGrants.reduce((total, row) => total + numberValue(row, ["distribution_amount"]), 0),
      foundationCampaigns: foundationCampaigns.length,
      foundationReports: foundationReports.length,
      civicPrograms: civicPrograms.length,
      civicServiceHours: civicServiceHours.reduce((total, row) => total + numberValue(row, ["hours"]), 0),
      civicJournals: civicJournals.length,
      civicForums: civicForums.length,
      civicPublications: civicPublications.length,
      civicOutreachProjects: civicOutreach.length,
      civicImpactScore: civicOutreach.reduce((total, row) => total + numberValue(row, ["impact_score"]), 0),
      civicCertifications: civicCertifications.length,
      civicExams: civicExams.length,
      voiceCoachMessages: voiceCoachConversations.length,
      voiceCoachExchanges: voiceCoachUsage.length,
      voiceCoachSeconds: voiceCoachUsage.reduce((total, row) => total + numberValue(row, ["audio_duration_seconds"]), 0),
      chartAnalystReports: chartAnalystReports.length,
      chartAnalystUsage: chartAnalystUsage.length,
      chartAnalystReviewMode: chartAnalystReports.filter((row) => value(row, ["dr_moricette_review_mode"]) === "true").length,
      tradingFloorSessions: tradingFloorSessions.length + liveTradingRooms.length,
      tradingFloorMessages: tradingFloorMessages.length,
      tradingFloorTradeIdeas: tradingFloorTradeIdeas.length,
      tradingFloorCommentary: tradingFloorCommentary.length,
      tradingFloorWatchlists: studentWatchlists.length,
      tradingFloorBiasReports: dailyBiasReports.length,
      tradingFloorLeaderboard: leaderboardScores.length,
      tradingFloorActiveTraders: uniqueCount([...tradingFloorMessages, ...tradingFloorTradeIdeas, ...studentWatchlists], ["student_id"]),
      tradingFloorSessionAttendance: tradingFloorMessages.length + studentWatchlists.length,
      tradingFloorSimulatorActivity: simulatorAttempts.length + simulatorAccounts.length,
      universityColleges: universityColleges.length,
      universityPrograms: universityPrograms.length,
      universityDegrees: universityDegrees.length,
      universityTranscripts: universityTranscripts.length,
      universityCredits: universityTranscripts.reduce((total, row) => total + numberValue(row, ["credit_hours"]), 0),
      universityAvgProgress: universityProgress.length ? Math.round(universityProgress.reduce((total, row) => total + numberValue(row, ["completion_percentage"]), 0) / universityProgress.length) : 0,
      universityHonors: universityHonors.length,
      globalRegionalDirectors: globalRegionalDirectors.length,
      globalCountryDirectors: globalCountryDirectors.length,
      globalCampuses: globalCampuses.length,
      globalRecruitment: globalRecruitment.length,
      globalFranchises: globalFranchises.length,
      globalPartners: globalPartners.length,
      globalLanguages: globalLanguages.length,
      globalEvents: globalEvents.length,
      globalStandards: globalStandards.length,
      globalInstructors: globalInstructors.length,
      globalEnrollment: globalPerformance.reduce((total, row) => total + numberValue(row, ["active_students"]), 0),
      affIdentities: affIdentities.length,
      affPassports: affPassports.length,
      affAchievements: affAchievements.length,
      affMentors: affMentors.length,
      affKnowledgeGraph: affKnowledgeGraph.length,
      affLegacyVault: affLegacyVault.length,
      affOSActivity: affOSActivity.length,
      civilizationPillars: civilizationPillars.length,
      civilizationIndexRecords: civilizationIndex.length,
      citizenshipRecords: citizenshipRecords.length,
      communityProjects: communityProjects.length,
      publicPolicyForums: publicPolicyForums.length,
      civilizationLibrary: civilizationLibrary.length,
      globalLeadershipPrograms: globalLeadershipPrograms.length,
      civilizationBeneficiaries: civilizationImpact.reduce((total, row) => total + numberValue(row, ["beneficiaries_count"]), 0),
      civilizationImpactScore: civilizationImpact.reduce((total, row) => total + numberValue(row, ["impact_score"]), 0),
      flourishingPrograms: flourishingPrograms.length,
      peaceInitiatives: peaceInitiatives.length,
      prosperityProjects: prosperityProjects.length,
      humanDevelopmentTracks: humanDevelopmentTracks.length,
      leadershipFellowships: leadershipFellowships.length,
      globalServiceCampaigns: globalServiceCampaigns.length,
      flourishingReports: flourishingReports.length,
      flourishingBeneficiaries: flourishingImpact.reduce((total, row) => total + numberValue(row, ["beneficiaries_count"]), 0),
      flourishingWellbeingScore: flourishingImpact.length ? Math.round(flourishingImpact.reduce((total, row) => total + numberValue(row, ["wellbeing_score"]), 0) / flourishingImpact.length) : 0,
      studentExperienceMissions: studentMissions.length,
      studentExperienceCompletedMissions: studentMissions.filter((row) => value(row, ["mission_status"]).toLowerCase() === "completed").length,
      studentExperienceBadges: studentBadges.length,
      studentExperienceJournalEntries: studentJournal.length,
      studentExperienceRecommendations: studentRecommendations.length,
      studentExperienceMentors: studentMentors.length,
      studentExperienceGoals: studentGoals.length,
      studentExperienceAvgStreak: studentStreaks.length ? Math.round(studentStreaks.reduce((total, row) => total + numberValue(row, ["current_streak"]), 0) / studentStreaks.length) : 0,
      mobileDevices: mobileDevices.length,
      mobileNotifications: mobileNotifications.length,
      mobileUnreadNotifications: mobileNotifications.filter((row) => !row.read_at).length,
      mobileSessions: mobileSessions.length,
      mobileDownloads: mobileDownloads.length,
      mobileActivity: mobileActivity.length,
      mobileActiveUsers: uniqueCount([...mobileSessions, ...mobileActivity], ["student_id"]),
      alumni: alumni.length,
      alumniEmploymentRate: percent(alumni.filter((row) => ["Employed", "Founder"].includes(value(row, ["employment_status"]))).length, alumni.length),
      alumniAverageEarnings: alumni.length ? Math.round(alumni.reduce((total, row) => total + numberValue(row, ["estimated_annual_earnings"]), 0) / alumni.length) : 0,
      alumniChapters: alumniChapters.length,
      alumniActiveChapters: alumniChapters.filter((row) => value(row, ["chapter_status"]) === "Active").length,
      alumniGroups: alumniGroups.length,
      alumniMentors: alumniMentors.length,
      alumniMentorParticipation: percent(alumniMentors.filter((row) => value(row, ["mentor_status"]) === "Active").length, alumniMentors.length),
      alumniEmployers: alumniEmployers.length,
      alumniHiringRequests: alumniEmployers.reduce((total, row) => total + numberValue(row, ["hiring_requests"]), 0),
      alumniEvents: alumniEvents.length,
      alumniDonations: alumniDonations.reduce((total, row) => total + numberValue(row, ["donation_amount"]), 0),
      alumniAwards: alumniAwards.length,
      alumniStories: alumniStories.length,
      publishingPublications: affBooks.length + affPublications.length + affResearchPapers.length + affJournals.length + affArticles.length,
      publishingBooks: affBooks.length,
      publishingAuthors: affAuthors.length,
      publishingDownloads: [...affBooks, ...affPublications, ...affResearchPapers, ...affJournals, ...affArticles].reduce((total, row) => total + numberValue(row, ["download_count"]), 0),
      publishingCitations: affResearchPapers.reduce((total, row) => total + numberValue(row, ["citation_count"]), 0),
      publishingMediaViews: [...affMediaLibrary, ...affPodcasts].reduce((total, row) => total + numberValue(row, ["view_count", "listen_count"]), 0),
      publishingSubscribers: affSubstackArchive.reduce((total, row) => total + numberValue(row, ["subscriber_count"]), 0),
      publishingReviews: affEditorialReviews.length,
      publishingCopyright: affCopyrightRegistry.length,
      economicEvents: economicEvents.length,
      economicHighImpactEvents: economicEvents.filter((row) => value(row, ["impact_level"]) === "High").length,
      economicReports: centralBankReports.length + inflationReports.length + currencyReports.length + globalRiskReports.length + geopoliticalReports.length,
      economicDownloads: researchDownloads.length,
      economicForecasts: economicForecasts.length,
      economicForecastAccuracy: economicForecasts.length ? Math.round(economicForecasts.reduce((total, row) => total + numberValue(row, ["accuracy_score"]), 0) / economicForecasts.length) : 0,
      economicRiskScore: globalRiskReports.length ? Math.round(globalRiskReports.reduce((total, row) => total + numberValue(row, ["risk_score"]), 0) / globalRiskReports.length) : 0,
      economicEngagement: researchDownloads.length + tradingFloorCommentary.length + economicEvents.length,
      investmentPortfolioValue: investmentPortfolios.reduce((total, row) => total + numberValue(row, ["portfolio_value"]), 0),
      investmentPortfolioPerformance: investmentPortfolios.length ? Math.round(investmentPortfolios.reduce((total, row) => total + numberValue(row, ["performance_percent"]), 0) / investmentPortfolios.length) : 0,
      investmentHoldings: portfolioHoldings.length,
      investmentAllocations: assetAllocations.length,
      investmentRiskReports: investmentRiskReports.length,
      investmentAverageVar: investmentRiskReports.length ? Math.round(investmentRiskReports.reduce((total, row) => total + numberValue(row, ["var_percent"]), 0) / investmentRiskReports.length) : 0,
      investmentCommitteeActivity: investmentCommittees.length,
      investmentCommitteeApprovals: investmentCommittees.filter((row) => value(row, ["decision_status"]) === "Approved").length,
      investmentResearchMemos: investmentResearchMemos.length,
      studentFunds: studentFunds.length,
      studentFundTopReturn: studentFunds.length ? Math.max(...studentFunds.map((row) => numberValue(row, ["risk_adjusted_return"]))) : 0,
      wealthProfiles: wealthProfiles.length,
      hedgeFundStrategies: hedgeFundStrategies.length,
      governanceCourses: constitutionalCourses.length,
      governancePrograms: governanceLeadershipPrograms.length,
      governancePolicyCases: publicPolicyCases.length,
      governanceProjects: nationBuildingProjects.length,
      governanceServiceHours: communityServiceRecords.reduce((total, row) => total + numberValue(row, ["service_hours"]), 0),
      governanceCertifications: leadershipCertifications.length,
      governancePublications: governancePublicationsRows.length,
      governanceEngagementScore: governanceMetrics.length ? Math.round(governanceMetrics.reduce((total, row) => total + numberValue(row, ["civic_engagement_score"]), 0) / governanceMetrics.length) : 0,
      governancePolicyParticipation: governanceMetrics.reduce((total, row) => total + numberValue(row, ["public_policy_participation"]), 0),
      thinkTankOutput: thinkTankReports.length + policyBriefs.length + foresightStudies.length + thinkTankPublications.length,
      thinkTankDownloads: [...thinkTankReports, ...policyBriefs, ...foresightStudies, ...thinkTankPublications].reduce((total, row) => total + numberValue(row, ["download_count"]), 0),
      thinkTankCitations: [...thinkTankReports, ...policyBriefs, ...foresightStudies, ...thinkTankPublications].reduce((total, row) => total + numberValue(row, ["citation_count"]), 0),
      thinkTankPolicyImpact: policyImpactMetrics.length ? Math.round(policyImpactMetrics.reduce((total, row) => total + numberValue(row, ["policy_impact_score"]), 0) / policyImpactMetrics.length) : 0,
      thinkTankFellows: researchFellows.length,
      thinkTankFellowPerformance: researchFellows.length ? Math.round(researchFellows.reduce((total, row) => total + numberValue(row, ["performance_score"]), 0) / researchFellows.length) : 0,
      thinkTankGrants: thinkTankResearchGrants.length,
      thinkTankScenarios: futureScenarios.length,
      thinkTankGlobalReach: policyImpactMetrics.reduce((total, row) => total + numberValue(row, ["countries_reached"]), 0),
      zoomAttendance: zoomAttendance.length,
      courseCompletion,
      revenueByPlan,
      recentActivity
    };
  }, [datasets]);

  const isUnavailable = (...tableNames: string[]) => tableNames.some((table) => unavailableTables.includes(table));

  const headlineMetrics: Metric[] = [
    { label: "Total Students", value: isUnavailable("students") ? "Unavailable" : String(analytics.totalStudents), detail: isUnavailable("students") ? "Student source unavailable" : `${analytics.newStudents30} new in 30 days`, icon: <Users size={22} />, accent: "Enrollment" },
    { label: "Course Completion", value: isUnavailable("students", "enrollments", "lessons", "lesson_progress") ? "Unavailable" : `${analytics.completionRate}%`, detail: isUnavailable("students", "enrollments", "lessons", "lesson_progress") ? "Academic progress source unavailable" : `${analytics.progressRows} completed lesson records`, icon: <BookOpenCheck size={22} />, accent: "Academic Progress" },
    { label: "Certificates Issued", value: isUnavailable("certificates", "digital_certificates") ? "Unavailable" : String(analytics.certificates), detail: isUnavailable("certificates", "digital_certificates", "students") ? "Credential source unavailable" : `${analytics.certifiedStudents} unique certified student${analytics.certifiedStudents === 1 ? "" : "s"} · ${analytics.certificateRate}% certification rate`, icon: <Award size={22} />, accent: "Credentialing" },
    { label: "Recorded Billing Revenue", value: isUnavailable("billing_history") ? "Unavailable" : money(analytics.revenue), detail: isUnavailable("billing_history") ? "Billing history source unavailable" : "Recorded billing transactions only", icon: <CircleDollarSign size={22} />, accent: "Financial Growth" }
  ];

  if (!authorized && !loading) {
    return (
      <>
        <PageHeader eyebrow="Executive Access" title="Academy command intelligence is restricted." text={message} />
        <Section>
          <SectionInner>
            <button className="bg-gold-500 px-5 py-3 font-bold text-navy-950" type="button" onClick={() => router.replace("/login")}>
              Return to Login
            </button>
          </SectionInner>
        </Section>
      </>
    );
  }

  return (
    <>
      <PageHeader
        eyebrow="Executive Analytics"
        title="Academy for Financial Future Command Center."
        text="A real-time executive operating dashboard for enrollment, academic progress, certification performance, media engagement, community activity, revenue, and instructor execution."
      />

      <Section>
        <SectionInner className="grid gap-6">
          <AdminRouteAudit routeName="/executive-command-center" />
          <div className="terminal-panel flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs uppercase tracking-[.22em] text-gold-300">Live Sync</p>
              <p className="mt-2 text-sm text-ink/72">{message}</p>
            </div>
            <button className="inline-flex items-center justify-center gap-2 border border-gold-500/45 px-4 py-2 text-sm font-semibold text-gold-300" type="button" onClick={loadAnalytics}>
              <Activity size={16} /> Refresh Intelligence
            </button>
          </div>

          <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {headlineMetrics.map((metric) => (
              <ExecutiveMetric key={metric.label} metric={metric} />
            ))}
          </section>

          <section className="grid gap-6 xl:grid-cols-[1.1fr_.9fr]">
            <div className="terminal-panel overflow-hidden">
              <div className="border-b border-gold-500/20 p-5">
                <div className="flex items-center gap-3">
                  <LineChart className="text-gold-300" size={22} />
                  <h2 className="text-xl font-semibold text-white">Academy Growth Analytics</h2>
                </div>
              </div>
              <div className="grid gap-px bg-gold-500/14 md:grid-cols-3">
                <Signal label="Active Students" value={analytics.activeStudents} denominator={Math.max(analytics.totalStudents, 1)} suffix=" enrolled" />
                <Signal label="Exam Pass Rate" value={analytics.examPassRate} denominator={100} suffix="%" />
                <Signal label="Assignment Approval" value={percent(analytics.approvedAssignments, analytics.assignments)} denominator={100} suffix="%" />
                <Signal label="Simulator Attempts" value={analytics.simulatorAttempts} denominator={Math.max(analytics.totalStudents * 4, 1)} suffix=" decisions" />
                <Signal label="Community Actions" value={analytics.communityActions} denominator={Math.max(analytics.totalStudents * 8, 1)} suffix=" actions" />
                <Signal label="TV Unique Viewers" value={analytics.tvUniqueViewers} denominator={Math.max(analytics.totalStudents, 1)} suffix=" viewers" />
              </div>
            </div>

            <div className="terminal-panel overflow-hidden">
              <div className="border-b border-gold-500/20 p-5">
                <div className="flex items-center gap-3">
                  <CalendarClock className="text-gold-300" size={22} />
                  <h2 className="text-xl font-semibold text-white">Recent Executive Activity</h2>
                </div>
              </div>
              <div className="grid gap-px bg-gold-500/14">
                {analytics.recentActivity.length === 0 ? (
                  <p className="bg-navy-950 p-5 text-ink/68">{tableErrors.length > 0 ? "No recent activity found in the available data sources." : "No recent academy activity found yet."}</p>
                ) : (
                  analytics.recentActivity.map((item, index) => (
                    <div key={`${item.type}-${index}`} className="bg-navy-950 p-4">
                      <p className="text-xs uppercase tracking-[.2em] text-gold-300">{item.type}</p>
                      <p className="mt-2 font-semibold text-white">{item.label}</p>
                      <p className="mt-1 text-sm text-ink/58">{new Date(item.date).toLocaleString()}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </section>

          <section className="grid gap-6 xl:grid-cols-2">
            <Panel title="Academic Operations" icon={<GraduationCap size={22} />}>
              <StatLine label="Courses" value={String(analytics.courses)} />
              <StatLine label="Lessons" value={String(analytics.lessons)} />
              <StatLine label="Exam Attempts" value={String(analytics.exams)} />
              <StatLine label="Average Exam Score" value={`${analytics.examAverage}%`} />
              <StatLine label="Assignments Submitted" value={String(analytics.assignments)} />
              <StatLine label="Assignments Graded" value={String(analytics.gradedAssignments)} />
              <StatLine label="Average Assignment Grade" value={`${analytics.averageGrade}%`} />
            </Panel>

            <Panel title="Media, Community, and Live Learning" icon={<Tv size={22} />}>
              <StatLine label="TV Broadcasts" value={String(analytics.tvBroadcasts)} />
              <StatLine label="Live Broadcasts" value={String(analytics.tvLive)} />
              <StatLine label="TV View Events" value={String(analytics.tvViews)} />
              <StatLine label="TV Subscriptions" value={String(analytics.tvSubscriptions)} />
              <StatLine label="Community Posts" value={String(analytics.socialPosts)} />
              <StatLine label="Zoom Attendance Records" value={String(analytics.zoomAttendance)} />
              <StatLine label="Instructor Activity" value={String(analytics.instructorActions)} />
            </Panel>
          </section>

          <section className="grid gap-6 xl:grid-cols-[1fr_420px]">
            <div className="terminal-panel overflow-hidden">
              <div className="border-b border-gold-500/20 p-5">
                <div className="flex items-center gap-3">
                  <BarChart3 className="text-gold-300" size={22} />
                  <h2 className="text-xl font-semibold text-white">Course Completion Intelligence</h2>
                </div>
              </div>
              <div className="grid gap-px bg-gold-500/14">
                {analytics.courseCompletion.length === 0 ? (
                  <p className="bg-navy-950 p-5 text-ink/68">Run the course seed migration to display course completion intelligence.</p>
                ) : (
                  analytics.courseCompletion.map((course) => (
                    <ProgressRow key={course.name} label={course.name} value={course.rate} detail={course.total === 0 ? "No eligible enrollments" : `${course.completed}/${course.total} expected lesson completions`} />
                  ))
                )}
              </div>
            </div>

            <Panel title="Membership Account Distribution" icon={<ShieldCheck size={22} />}>
              {isUnavailable("student_memberships") ? (
                <p className="bg-navy-950 p-5 text-sm text-ink/68">Membership account data is unavailable.</p>
              ) : Object.entries(analytics.revenueByPlan).length === 0 ? (
                <p className="bg-navy-950 p-5 text-sm text-ink/68">No membership accounts recorded yet.</p>
              ) : (
                Object.entries(analytics.revenueByPlan).map(([plan, count]) => (
                  <ProgressRow key={plan} label={plan} value={percent(count, Math.max(analytics.memberships, 1))} detail={`${count} student account${count === 1 ? "" : "s"}`} compact />
                ))
              )}
            </Panel>
          </section>

          <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <ExecutiveTile icon={<ClipboardCheck size={20} />} label="Grading Metrics" value={`${analytics.gradedAssignments}/${analytics.assignments}`} detail="graded submissions" />
            <ExecutiveTile icon={<Brain size={20} />} label="Simulator Performance" value={`${analytics.simulatorAvgPoints} pts`} detail={`${analytics.simulatorCredits} certification credits`} />
            <ExecutiveTile icon={<Radio size={20} />} label="TV Studio Viewership" value={`${analytics.tvUniqueViewers}`} detail={`${analytics.tvViews} total watch events`} />
            <ExecutiveTile icon={<BookOpenCheck size={20} />} label="Research Institute" value={`${analytics.researchPublications}`} detail={`${analytics.researchSubmissions} submissions, ${analytics.researchDownloads} PDFs`} />
            <ExecutiveTile icon={<CalendarClock size={20} />} label="Events Division" value={`${analytics.events}`} detail={`${analytics.eventRegistrations} registrations, ${analytics.eventCertificates} certificates`} />
            <ExecutiveTile icon={<GraduationCap size={20} />} label="Campus Expansion" value={`${analytics.campuses}`} detail={`${analytics.campusApplications} applications, ${money(analytics.campusRevenue)} revenue`} />
            <ExecutiveTile icon={<CircleDollarSign size={20} />} label="Endowment Fund" value={money(analytics.endowmentValue)} detail={`${analytics.endowmentDonors} donors, ${money(analytics.scholarshipFunds)} scholarships`} />
            <ExecutiveTile icon={<Award size={20} />} label="Foundation Impact" value={`${analytics.foundationBeneficiaries}`} detail={`${analytics.foundationPrograms} programs, ${money(analytics.foundationGrants)} grants`} />
            <ExecutiveTile icon={<ShieldCheck size={20} />} label="Civic Leadership" value={`${analytics.civicPrograms}`} detail={`${analytics.civicServiceHours} service hours, ${analytics.civicCertifications} ethics certifications`} />
            <ExecutiveTile icon={<Mic size={20} />} label="AI Voice Coach" value={isUnavailable("voice_coach_conversations", "voice_coach_usage_events") ? "Unavailable" : `${analytics.voiceCoachExchanges}`} detail={isUnavailable("voice_coach_conversations", "voice_coach_usage_events") ? "Voice Coach source unavailable" : `${analytics.voiceCoachMessages} messages, ${analytics.voiceCoachSeconds} transcription seconds`} />
            <ExecutiveTile icon={<BarChart3 size={20} />} label="AI Chart Analyst" value={isUnavailable("chart_analyst_reports") ? "Unavailable" : `${analytics.chartAnalystReports}`} detail={isUnavailable("chart_analyst_reports", "chart_analyst_usage_events") ? "Chart Analyst source unavailable" : `No verified grade; ${analytics.chartAnalystReviewMode} review requests`} />
            <ExecutiveTile icon={<ChartCandlestick size={20} />} label="Virtual Trading Floor" value={isUnavailable("trading_floor_messages", "trade_ideas", "student_watchlists") ? "Unavailable" : `${analytics.tradingFloorActiveTraders}`} detail={isUnavailable("trading_floor_messages", "trade_ideas", "student_watchlists") ? "Trading Floor source unavailable" : `${analytics.tradingFloorTradeIdeas} ideas, ${analytics.tradingFloorMessages} messages`} />
            <ExecutiveTile icon={<GraduationCap size={20} />} label="Global University" value={`${analytics.universityColleges}`} detail={`${analytics.universityDegrees} degrees, ${analytics.universityTranscripts} transcripts`} />
            <ExecutiveTile icon={<TrendingUp size={20} />} label="Global Network" value={`${analytics.globalCampuses}`} detail={`${analytics.globalCountryDirectors} country directors, ${analytics.globalEnrollment} students`} />
            <ExecutiveTile icon={<Network size={20} />} label="AFF OS" value={`${analytics.affIdentities}`} detail={`${analytics.affPassports} passports, ${analytics.affAchievements} achievements`} />
            <ExecutiveTile icon={<Sprout size={20} />} label="Digital Civilization" value={`${analytics.communityProjects}`} detail={`${analytics.civilizationBeneficiaries} beneficiaries, ${analytics.publicPolicyForums} forums`} />
            <ExecutiveTile icon={<HeartPulse size={20} />} label="Human Flourishing" value={`${analytics.flourishingPrograms}`} detail={`${analytics.flourishingBeneficiaries} beneficiaries, ${analytics.flourishingWellbeingScore} wellbeing score`} />
            <ExecutiveTile icon={<Trophy size={20} />} label="Student Experience 2.0" value={`${analytics.studentExperienceCompletedMissions}/${analytics.studentExperienceMissions}`} detail={`${analytics.studentExperienceBadges} badges, ${analytics.studentExperienceAvgStreak} avg streak`} />
            <ExecutiveTile icon={<Smartphone size={20} />} label="Mobile Super App" value={`${analytics.mobileActiveUsers}`} detail={`${analytics.mobileDevices} devices, ${analytics.mobileDownloads} offline downloads`} />
            <ExecutiveTile icon={<Award size={20} />} label="Global Alumni Network" value={`${analytics.alumni}`} detail={`${analytics.alumniEmploymentRate}% employment, ${money(analytics.alumniDonations)} donations`} />
            <ExecutiveTile icon={<BookOpenCheck size={20} />} label="Publishing House" value={`${analytics.publishingPublications}`} detail={`${analytics.publishingDownloads} downloads, ${analytics.publishingMediaViews} media views`} />
            <ExecutiveTile icon={<LineChart size={20} />} label="Economic Intelligence" value={`${analytics.economicReports}`} detail={`${analytics.economicForecastAccuracy}% forecast accuracy, ${analytics.economicRiskScore}/100 risk`} />
            <ExecutiveTile icon={<CircleDollarSign size={20} />} label="Investment Bank Institute" value={money(analytics.investmentPortfolioValue)} detail={`${analytics.studentFunds} student funds, ${analytics.investmentAverageVar}% avg VaR`} />
            <ExecutiveTile icon={<ShieldCheck size={20} />} label="Governance School" value={`${analytics.governanceCertifications}`} detail={`${analytics.governanceServiceHours} service hours, ${analytics.governanceEngagementScore}/100 civic score`} />
            <ExecutiveTile icon={<Brain size={20} />} label="Global Think Tank" value={`${analytics.thinkTankOutput}`} detail={`${analytics.thinkTankDownloads} downloads, ${analytics.thinkTankPolicyImpact}/100 policy impact`} />
            <ExecutiveTile icon={<Star size={20} />} label="Academy Growth" value={`${analytics.newStudents30}`} detail="new enrollments in 30 days" />
          </section>

          {tableErrors.length > 0 ? (
            <details className="terminal-panel p-5 text-sm text-ink/68">
              <summary className="cursor-pointer text-gold-300">Optional data sources needing migration or RLS access</summary>
              <ul className="mt-4 grid gap-2">
                {tableErrors.map((error) => (
                  <li key={error}>{error}</li>
                ))}
              </ul>
            </details>
          ) : null}
        </SectionInner>
      </Section>
    </>
  );
}

function ExecutiveMetric({ metric }: { metric: Metric }) {
  return (
    <article className="terminal-panel p-5 shadow-gold">
      <div className="flex items-center justify-between gap-3">
        <div className="text-gold-300">{metric.icon}</div>
        <span className="border border-gold-500/30 px-2 py-1 text-[11px] uppercase tracking-[.18em] text-gold-300">{metric.accent}</span>
      </div>
      <p className="mt-6 text-sm uppercase tracking-[.22em] text-ink/54">{metric.label}</p>
      <p className="mt-2 font-serif text-4xl font-semibold text-white">{metric.value}</p>
      <p className="mt-3 text-sm text-ink/64">{metric.detail}</p>
    </article>
  );
}

function Signal({ label, value, denominator, suffix }: { label: string; value: number; denominator: number; suffix: string }) {
  const fill = Math.min(100, Math.max(0, suffix === "%" ? value : percent(value, denominator)));
  return (
    <div className="bg-navy-950 p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-ink/68">{label}</p>
        <CheckCircle2 className="text-gold-300" size={18} />
      </div>
      <p className="mt-3 text-2xl font-semibold text-white">{value}{suffix === "%" ? "%" : ""}</p>
      <div className="mt-4 h-2 bg-navy-800">
        <div className="h-full bg-gold-500" style={{ width: `${fill}%` }} />
      </div>
      <p className="mt-2 text-xs text-ink/50">{suffix === "%" ? "performance ratio" : suffix}</p>
    </div>
  );
}

function Panel({ title, icon, children }: { title: string; icon: ReactNode; children: ReactNode }) {
  return (
    <section className="terminal-panel overflow-hidden">
      <div className="border-b border-gold-500/20 p-5">
        <div className="flex items-center gap-3">
          <span className="text-gold-300">{icon}</span>
          <h2 className="text-xl font-semibold text-white">{title}</h2>
        </div>
      </div>
      <div className="grid gap-px bg-gold-500/14">{children}</div>
    </section>
  );
}

function StatLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 bg-navy-950 p-4">
      <span className="text-sm text-ink/68">{label}</span>
      <span className="font-semibold text-white">{value}</span>
    </div>
  );
}

function ProgressRow({ label, value, detail, compact = false }: { label: string; value: number; detail: string; compact?: boolean }) {
  return (
    <div className={`bg-navy-950 ${compact ? "p-0" : "p-5"}`}>
      <div className={compact ? "py-3" : ""}>
        <div className="flex items-center justify-between gap-4">
          <p className="font-semibold text-white">{label}</p>
          <p className="text-sm font-semibold text-gold-300">{value}%</p>
        </div>
        <div className="mt-3 h-2 bg-navy-800">
          <div className="h-full bg-gold-500" style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
        </div>
        <p className="mt-2 text-xs text-ink/54">{detail}</p>
      </div>
    </div>
  );
}

function ExecutiveTile({ icon, label, value, detail }: { icon: ReactNode; label: string; value: string; detail: string }) {
  return (
    <article className="terminal-panel p-5">
      <div className="text-gold-300">{icon}</div>
      <p className="mt-4 text-sm uppercase tracking-[.18em] text-ink/54">{label}</p>
      <p className="mt-2 text-2xl font-semibold text-white">{value}</p>
      <p className="mt-2 text-sm text-ink/62">{detail}</p>
    </article>
  );
}
