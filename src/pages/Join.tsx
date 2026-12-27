import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Play,
  ArrowRight,
  ExternalLink,
  Sparkles,
  Lock,
  Upload,
  Link as LinkIcon,
  FileText,
  X,
  Check,
  MessageCircle,
  Send,
  Plus,
  CheckCircle2,
  User,
  Hash,
  Phone,
  Mail,
  GraduationCap,
  Code2,
  Palette,
  Briefcase,
  PenTool,
  Mic,
  Video,
  Handshake,
} from 'lucide-react';
import landingPoster from '../assets/Homepage/landing_poster.jpg';
import { supabase } from '../lib/supabase';
import { isValidEmail } from '../lib/utils';

const CORE_TEAM_WHATSAPP_GROUP_URL = 'https://chat.whatsapp.com/LtMJs4W6NLHHsKrtXfAJLP';
const CUIMS_PORTAL_URL = 'https://uims.cuchd.in/';
const WHATSAPP_CHANNEL_URL = 'https://whatsapp.com/channel/0029Vb8eGmx7YScy56dDu93n';

const MAX_RESUME_SIZE_BYTES = 5 * 1024 * 1024; // 5MB
const ALLOWED_RESUME_EXTENSIONS = ['pdf', 'doc', 'docx'];
const ALLOWED_RESUME_MIME_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
];

const YEAR_OPTIONS = [
  { short: '1st', value: '1st Year' },
  { short: '2nd', value: '2nd Year' },
  { short: '3rd', value: '3rd Year' },
  { short: '4th', value: '4th Year' },
  { short: '5th', value: '5th Year' },
];

const TEAM_OPTIONS = [
  { name: 'Tech Team', subtitle: 'Web, AI & Cloud', icon: Code2 },
  { name: 'Design Team', subtitle: 'UI/UX & Visuals', icon: Palette },
  { name: 'Management Team', subtitle: 'Events & Ops', icon: Briefcase },
  { name: 'Content Team', subtitle: 'Copy & Socials', icon: PenTool },
  { name: 'Anchor Team', subtitle: 'Stage & Hosting', icon: Mic },
  { name: 'Video & Media Team', subtitle: 'Reels & Shoots', icon: Video },
  { name: 'Sponsorship & Outreach', subtitle: 'Partners & PR', icon: Handshake },
];

const recruitmentSteps = [
  {
    step: 1,
    title: 'Submit Application',
    desc: 'Complete your details, choose your tracks, and attach your resume.',
  },
  {
    step: 2,
    title: 'Profile & Portfolio Review',
    desc: 'Our core leadership evaluates every application and project portfolio.',
  },
  {
    step: 3,
    title: 'Core Team Interview',
    desc: 'Shortlisted candidates receive a call or WhatsApp message with interview timings.',
  },
  {
    step: 4,
    title: 'Official Onboarding',
    desc: 'Selected talent joins the ADC Core Team to lead tracks and flagship events.',
  },
];

const cuimsSteps = [
  { step: 1, title: 'Log in to CUIMS', desc: 'Access the official CUIMS portal using your university UID and password.' },
  { step: 2, title: 'Open Navigation Menu', desc: 'Click the Navigation Bar menu icon located at the top-left corner of your dashboard.' },
  { step: 3, title: 'Open SRMS', desc: 'Scroll down and open the Student Relation Management System (SRMS) module.' },
  { step: 4, title: 'Clubs & Societies', desc: "Select the 'Clubs & Societies' tab from the system menu." },
  { step: 5, title: 'Entity Type: Co-curricular', desc: "Choose 'Co-curricular' as the entity type for registration." },
  { step: 6, title: 'Select Category', desc: 'Select the appropriate category (Club, Department Society, Professional Society, or Community).' },
  { step: 7, title: 'Find & Register', desc: "Search for 'Alexa Developers Community' and click Join/Register." },
  { step: 8, title: 'Submit Request', desc: 'Confirm and submit your membership registration request.' },
  { step: 9, title: 'Check Application Status', desc: "Navigate to 'My Joined Clubs' to monitor your application progress." },
  { step: 10, title: 'Official Member!', desc: "Once your status updates to 'Approved', you are officially an ADC CU member!" },
];

const isValidHttpUrl = (value: string): boolean => {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

const isValidPhoneNumber = (value: string): boolean => {
  const digits = value.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15;
};

const Join: React.FC = () => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isHiringOpen, setIsHiringOpen] = useState<boolean | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const formSectionRef = useRef<HTMLElement>(null);
  const applicationCardRef = useRef<HTMLDivElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);

  const [formData, setFormData] = useState({
    name: '',
    uid: '',
    phone: '',
    email: '',
    degree: '',
    year: '',
    resume: '',
    reason: '',
  });
  const [selectedTeams, setSelectedTeams] = useState<string[]>([]);
  const [resumeMode, setResumeMode] = useState<'upload' | 'link'>('upload');
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    const fetchHiringStatus = async () => {
      const { data, error } = await supabase
        .from('site_settings')
        .select('value')
        .eq('key', 'core_team_hiring_open')
        .maybeSingle();

      if (!isMounted) return;
      if (!error && data && typeof data.value === 'boolean') {
        setIsHiringOpen(data.value);
      } else {
        setIsHiringOpen(true);
      }
    };

    fetchHiringStatus();
    return () => {
      isMounted = false;
    };
  }, []);

  const progress = useMemo(() => {
    const detailsDone =
      formData.name.trim().length > 0 &&
      formData.uid.trim().length > 0 &&
      formData.phone.trim().length > 0 &&
      formData.email.trim().length > 0 &&
      formData.degree.trim().length > 0 &&
      formData.year.trim().length > 0;
    const teamsDone = selectedTeams.length > 0;
    const resumeDone =
      resumeMode === 'upload' ? Boolean(resumeFile) : formData.resume.trim().length > 0;
    const reasonDone = formData.reason.trim().length > 0;

    const checks = [
      formData.name.trim().length > 0,
      formData.uid.trim().length > 0,
      formData.phone.trim().length > 0,
      formData.email.trim().length > 0,
      formData.degree.trim().length > 0,
      formData.year.trim().length > 0,
      teamsDone,
      resumeDone,
      reasonDone,
    ];
    const percent = Math.round((checks.filter(Boolean).length / checks.length) * 100);
    return { detailsDone, teamsDone, resumeDone, reasonDone, percent };
  }, [formData, selectedTeams, resumeMode, resumeFile]);

  const scrollToApplication = () => {
    formSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setTimeout(() => {
      nameInputRef.current?.focus({ preventScroll: true });
    }, 550);
  };

  useEffect(() => {
    if (!isSuccess) return;
    const frameId = requestAnimationFrame(() => {
      applicationCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    return () => cancelAnimationFrame(frameId);
  }, [isSuccess]);

  const handleFieldChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    if (errorMessage) setErrorMessage(null);
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const toggleTeam = (teamName: string) => {
    if (errorMessage) setErrorMessage(null);
    setSelectedTeams((prev) =>
      prev.includes(teamName) ? prev.filter((item) => item !== teamName) : [...prev, teamName]
    );
  };

  const validateAndSetResumeFile = (file?: File): boolean => {
    if (!file) return false;
    setErrorMessage(null);

    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    const isAllowedExt = ALLOWED_RESUME_EXTENSIONS.includes(ext);
    const isAllowedMime = !file.type || ALLOWED_RESUME_MIME_TYPES.includes(file.type);

    if (!isAllowedExt || !isAllowedMime) {
      setErrorMessage('Please upload a PDF, DOC, or DOCX resume file.');
      return false;
    }

    if (file.size > MAX_RESUME_SIZE_BYTES) {
      setErrorMessage('Resume file size must be 5MB or smaller.');
      return false;
    }

    setResumeFile(file);
    return true;
  };

  const handleResumeFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const ok = validateAndSetResumeFile(e.target.files?.[0]);
    if (!ok) e.target.value = '';
  };

  const handleResumeDrop = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setIsDraggingFile(false);
    validateAndSetResumeFile(e.dataTransfer.files?.[0]);
  };

  const uploadResumeFile = async (file: File, uid: string): Promise<string> => {
    const ext = file.name.split('.').pop()?.toLowerCase() || 'pdf';
    const safeUid = uid.trim().replace(/[^a-zA-Z0-9_-]/g, '_') || 'applicant';
    const randomPart = Math.random().toString(36).substring(2, 8);
    const filePath = `${safeUid}_${Date.now()}_${randomPart}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from('resumes')
      .upload(filePath, file, {
        upsert: false,
        contentType: file.type || undefined,
      });

    if (uploadError) {
      throw uploadError;
    }

    return `resumes/${filePath}`;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!formData.name.trim()) {
      setErrorMessage('Please enter your full name.');
      return;
    }

    if (!formData.uid.trim()) {
      setErrorMessage('Please enter your University UID.');
      return;
    }

    if (!isValidPhoneNumber(formData.phone)) {
      setErrorMessage('Please enter a valid 10 to 15 digit mobile number.');
      return;
    }

    if (!isValidEmail(formData.email)) {
      setErrorMessage('Please enter a valid email address (e.g. name@example.com or student@cuchd.in).');
      return;
    }

    if (!formData.degree.trim()) {
      setErrorMessage('Please enter your degree / branch.');
      return;
    }

    if (!formData.year) {
      setErrorMessage('Please select your current year.');
      return;
    }

    if (selectedTeams.length === 0) {
      setErrorMessage('Please select at least one team you want to join.');
      return;
    }

    if (resumeMode === 'upload' && !resumeFile) {
      setErrorMessage('Please upload your resume (PDF, DOC, or DOCX) or switch to Drive Link.');
      return;
    }

    if (resumeMode === 'link' && !isValidHttpUrl(formData.resume.trim())) {
      setErrorMessage('Please provide a valid http:// or https:// Google Drive resume link.');
      return;
    }

    if (!formData.reason.trim()) {
      setErrorMessage('Please tell us why you want to join this team.');
      return;
    }

    setIsSubmitting(true);

    try {
      const { data: hiringSetting } = await supabase
        .from('site_settings')
        .select('value')
        .eq('key', 'core_team_hiring_open')
        .maybeSingle();

      if (hiringSetting && hiringSetting.value === false) {
        setIsSubmitting(false);
        setIsHiringOpen(false);
        setErrorMessage('Core Team applications are currently closed.');
        return;
      }

      let resumeUrl = formData.resume.trim();
      if (resumeMode === 'upload' && resumeFile) {
        resumeUrl = await uploadResumeFile(resumeFile, formData.uid);
      }

      const { error: supabaseError } = await supabase
        .from('core_team_applications')
        .insert([
          {
            name: formData.name.trim(),
            uid: formData.uid.trim(),
            phone: formData.phone.trim(),
            email: formData.email.trim(),
            year: formData.year.trim(),
            degree: formData.degree.trim(),
            resume: resumeUrl,
            team: selectedTeams.join(', '),
            reason: formData.reason.trim(),
          },
        ]);

      if (supabaseError) {
        console.error('Failed to save application to backend:', supabaseError);
        setIsSubmitting(false);
        setErrorMessage(supabaseError.message || 'Failed to save application. Please try again.');
        return;
      }

      setIsSubmitting(false);
      setIsSuccess(true);
      setErrorMessage(null);
      setResumeFile(null);
      setResumeMode('upload');
      setSelectedTeams([]);
      setFormData({
        name: '',
        uid: '',
        phone: '',
        email: '',
        degree: '',
        year: '',
        resume: '',
        reason: '',
      });
    } catch (error: unknown) {
      console.error('Error submitting application:', error);
      setIsSubmitting(false);
      const message =
        error instanceof Error ? error.message : 'Something went wrong! Please try again later.';
      setErrorMessage(message);
    }
  };

  return (
    <div
      className="w-full bg-surface text-on-surface pb-24 pt-24 sm:pt-28 relative overflow-x-clip"
    >
      {/* Ambient Radial Glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed top-20 -left-32 w-[28rem] h-[28rem] rounded-full bg-[#00caff]/12 blur-3xl -z-0 hidden md:block"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed bottom-10 -right-32 w-[28rem] h-[28rem] rounded-full bg-[#006783]/12 blur-3xl -z-0 hidden md:block"
      />

      {/* ── HERO HEADER ── */}
      <div className="relative z-10 text-center px-6 mb-8 sm:mb-10">
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/75 backdrop-blur-md border border-[#00caff]/30 shadow-sm mb-5"
        >
          <span
            className={`w-2 h-2 rounded-full ${
              isHiringOpen === false ? 'bg-slate-400' : 'bg-[#00caff] animate-pulse'
            }`}
          />
          <span className="font-label-sm text-[11px] font-bold uppercase tracking-[0.2em] text-[#006783]">
            {isHiringOpen === false
              ? 'ADC CU · Community Portal'
              : 'ADC CU · Core Team Recruitment Open'}
          </span>
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: -18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7 }}
          className="text-4xl sm:text-5xl md:text-7xl lg:text-8xl font-headline-xl tracking-tighter mb-4 sm:mb-6 font-bold drop-shadow-sm text-[#001f2a]"
        >
          JOIN THE{' '}
          <span className="bg-gradient-to-r from-[#006783] via-[#0ea5e9] to-[#00caff] bg-clip-text text-transparent">
            FUTURE.
          </span>
        </motion.h1>
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.7, delay: 0.15 }}
          className="text-on-surface-variant text-base md:text-lg max-w-2xl mx-auto leading-relaxed font-body-lg"
        >
          Become a part of an elite network of developers, designers, and innovators. Watch our
          community showcase, apply for the Core Team, or follow the CUIMS registration process.
        </motion.p>
      </div>

      {/* ── VIDEO SHOWCASE CONTAINER ── */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, delay: 0.2 }}
        className="relative z-10 mx-auto px-5 sm:px-6 mb-8 sm:mb-10"
        style={{ maxWidth: '900px' }}
      >
        <div className="p-2 sm:p-3 rounded-3xl sm:rounded-[2rem] bg-white/65 backdrop-blur-xl border border-white/80 shadow-[0_24px_70px_-15px_rgba(0,103,131,0.26)]">
          <div
            className="relative rounded-2xl sm:rounded-[1.5rem] overflow-hidden bg-[#001f2a]"
            style={{ width: '100%', aspectRatio: '16/9', minHeight: '200px' }}
          >
            {!isPlaying ? (
              <div className="absolute inset-0 cursor-pointer group" onClick={() => setIsPlaying(true)}>
                <img
                  src={landingPoster}
                  alt="Showcase Thumbnail"
                  className="absolute inset-0 w-full h-full object-cover opacity-85 group-hover:scale-[1.02] transition-transform duration-500"
                />
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(to bottom, rgba(0,103,131,0.18), rgba(0,31,42,0.82))',
                  }}
                />
                <div className="absolute top-4 left-4 inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#001f2a]/70 backdrop-blur-md border border-white/20 text-white text-[11px] font-mono uppercase tracking-wider">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#00caff]" />
                  ADC CU Showcase
                </div>
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="relative flex items-center justify-center">
                    <span className="absolute w-20 h-20 rounded-full bg-[#00caff]/25 animate-ping" />
                    <div
                      className="relative group-hover:border-[#00caff] group-hover:shadow-[0_0_35px_rgba(0,202,255,0.6)] group-hover:scale-105 transition-all duration-300"
                      style={{
                        width: 78,
                        height: 58,
                        border: '1px solid rgba(255,255,255,0.45)',
                        background: 'rgba(0,103,131,0.78)',
                        backdropFilter: 'blur(12px)',
                        borderRadius: 18,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Play
                        className="group-hover:text-[#00caff] group-hover:fill-[#00caff] transition-colors duration-300"
                        style={{ width: 26, height: 26, fill: 'white', color: 'white', marginLeft: 3 }}
                      />
                    </div>
                  </div>
                </div>
                <div className="absolute bottom-4 left-5 right-5 flex items-center justify-between text-xs text-white/85">
                  <span className="font-medium">Discover what we build at Chandigarh University</span>
                  <span className="hidden sm:inline font-mono text-[#00caff]">Play Video</span>
                </div>
              </div>
            ) : (
              <iframe
                style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 'none' }}
                src="https://www.youtube.com/embed/Eng0oWg-ECk?autoplay=1&rel=0"
                title="ADC Showcase - Why Join Us?"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
              />
            )}
          </div>
        </div>
      </motion.div>

      {/* ── QUICK ACTION BUTTONS ── */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.25 }}
        className="relative z-10 flex flex-wrap items-center justify-center gap-3.5 sm:gap-4 px-5 sm:px-6 mb-12 sm:mb-16"
      >
        {isHiringOpen === false ? (
          <button
            type="button"
            onClick={scrollToApplication}
            className="px-8 py-4 bg-slate-200 text-slate-600 font-label-md font-bold text-sm uppercase tracking-wider rounded-full flex items-center justify-center gap-2 border border-slate-300 cursor-pointer"
          >
            Core Team Hiring Closed <Lock size={17} />
          </button>
        ) : (
          <button
            type="button"
            onClick={scrollToApplication}
            className="px-8 py-4 bg-gradient-to-r from-[#006783] to-[#005168] text-white font-label-md font-bold text-sm uppercase tracking-wider rounded-full hover:shadow-[0_12px_30px_-6px_rgba(0,202,255,0.45)] hover:-translate-y-0.5 transition-all shadow-lg flex items-center justify-center gap-2 cursor-pointer"
          >
            Apply for Core Team <Sparkles size={18} className="text-[#00caff]" />
          </button>
        )}
        <a
          href={CUIMS_PORTAL_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="px-7 py-3.5 sm:px-8 sm:py-4 border-2 border-[#006783] text-[#006783] font-label-md font-bold text-sm uppercase tracking-wider rounded-full hover:bg-[#006783]/10 hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2 bg-white/60 backdrop-blur-sm"
        >
          Open CUIMS Portal <ExternalLink size={17} />
        </a>
        <a
          href={WHATSAPP_CHANNEL_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="px-7 py-3.5 sm:px-8 sm:py-4 border border-outline-variant/60 text-on-surface-variant hover:text-[#006783] hover:border-[#006783] font-label-md font-bold text-sm uppercase tracking-wider rounded-full hover:bg-white/80 transition-all flex items-center justify-center gap-2 bg-white/50 backdrop-blur-sm"
        >
          Join WhatsApp Channel <ArrowRight size={17} />
        </a>
      </motion.div>

      {/* ══════════════════════════════════════════════════════════════════════
          CORE TEAM APPLICATION STUDIO (Glassmorphic Split Architecture)
         ══════════════════════════════════════════════════════════════════════ */}
      <section
        id="core-team-apply"
        ref={formSectionRef}
        className="relative z-10 px-5 sm:px-6 max-w-6xl mx-auto mb-16 sm:mb-24 scroll-mt-24"
      >
        {/* Mobile Intro Header (always above the application form on mobile/tablet) */}
        <div className="lg:hidden mb-6">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#006783]/10 border border-[#006783]/20 mb-3.5">
            <span
              className={`w-2 h-2 rounded-full ${
                isHiringOpen === false ? 'bg-slate-400' : 'bg-[#00caff] animate-pulse'
              }`}
            />
            <span className="font-label-sm text-[11px] font-bold uppercase tracking-widest text-[#006783]">
              {isHiringOpen === false ? 'Applications Closed' : 'Core Team Recruitment'}
            </span>
          </div>

          <h2 className="text-3xl sm:text-4xl font-headline-lg font-bold text-[#001f2a] mb-3 tracking-tight leading-tight">
            Want to lead the{' '}
            <span className="text-[#006783]">ecosystem?</span>
          </h2>

          <p className="text-on-surface-variant font-body-lg text-sm sm:text-base leading-relaxed">
            We are constantly looking for exceptional talent to join the ADC Core Team. If you have
            the drive to architect operations, lead technical tracks, or shape the future of our
            community, step up to the challenge.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* LEFT COLUMN: Sticky Narrative + Recruitment Roadmap (below form on mobile) */}
          <div className="order-2 lg:order-1 lg:col-span-5 lg:sticky lg:top-24">
            <div className="hidden lg:inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#006783]/10 border border-[#006783]/20 mb-4">
              <span
                className={`w-2 h-2 rounded-full ${
                  isHiringOpen === false ? 'bg-slate-400' : 'bg-[#00caff] animate-pulse'
                }`}
              />
              <span className="font-label-sm text-[11px] font-bold uppercase tracking-widest text-[#006783]">
                {isHiringOpen === false ? 'Applications Closed' : 'Core Team Recruitment'}
              </span>
            </div>

            <h2 className="hidden lg:block text-3xl md:text-5xl font-headline-lg font-bold text-[#001f2a] mb-4 tracking-tight leading-tight">
              Want to lead the{' '}
              <span className="text-[#006783]">ecosystem?</span>
            </h2>

            <p className="hidden lg:block text-on-surface-variant font-body-lg text-sm sm:text-base leading-relaxed mb-7">
              We are constantly looking for exceptional talent to join the ADC Core Team. If you
              have the drive to architect operations, lead technical tracks, or shape the future of
              our community, step up to the challenge.
            </p>

            {/* 4-Step Connected Timeline */}
            <div className="relative space-y-3.5 mb-6">
              <div
                aria-hidden="true"
                className="hidden sm:block absolute left-[2.1rem] top-8 bottom-8 w-px bg-gradient-to-b from-[#00caff]/60 via-[#006783]/30 to-transparent"
              />
              {recruitmentSteps.map((s) => (
                <div
                  key={s.step}
                  className="glass-card rounded-3xl p-4 sm:p-5 border border-white/70 shadow-sm flex items-start gap-4 hover:border-[#00caff]/50 transition-all"
                >
                  <div className="relative z-10 w-9 h-9 rounded-2xl bg-gradient-to-br from-[#006783] to-[#004d63] text-white font-mono text-sm font-bold flex items-center justify-center shrink-0 shadow-md">
                    {s.step}
                  </div>
                  <div>
                    <h4 className="font-headline-md text-base font-bold text-on-surface mb-0.5">
                      {s.title}
                    </h4>
                    <p className="text-on-surface-variant text-xs sm:text-sm leading-relaxed">
                      {s.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            {/* Live Selected Tracks Preview OR WhatsApp Info */}
            {selectedTeams.length > 0 && !isSuccess ? (
              <div className="rounded-2xl sm:rounded-3xl bg-white/75 backdrop-blur-xl border border-[#00caff]/40 p-4 sm:p-5 shadow-sm">
                <p className="font-label-sm text-[11px] font-bold uppercase tracking-widest text-[#006783] mb-2">
                  Selected Tracks ({selectedTeams.length})
                </p>
                <div className="flex flex-wrap gap-1.5 sm:gap-2">
                  {selectedTeams.map((team) => (
                    <span
                      key={team}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#006783] text-white text-[11px] sm:text-xs font-semibold"
                    >
                      <Check size={11} /> {team}
                    </span>
                  ))}
                </div>
              </div>
            ) : (
              <div className="rounded-2xl sm:rounded-3xl bg-gradient-to-br from-[#001f2a] to-[#004d63] text-white p-4 sm:p-5 flex items-start gap-3 shadow-lg">
                <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-[#25D366]/20 text-[#25D366] flex items-center justify-center shrink-0">
                  <MessageCircle size={17} />
                </div>
                <div>
                  <h4 className="font-headline-md text-xs sm:text-sm font-bold text-[#00caff] mb-0.5">
                    Recruitment WhatsApp Group
                  </h4>
                  <p className="text-[11px] sm:text-xs text-white/80 leading-relaxed">
                    Right after submitting, you&apos;ll unlock the Core Team Recruitment WhatsApp
                    group link for interview slots and updates.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* RIGHT COLUMN: Elevated Glassmorphic Application Card (first on mobile) */}
          <div ref={applicationCardRef} className="order-1 lg:order-2 lg:col-span-7 scroll-mt-24">
            <div className="relative bg-white/85 backdrop-blur-2xl border border-white/80 rounded-3xl sm:rounded-[2.5rem] shadow-[0_20px_55px_-15px_rgba(0,103,131,0.2)] overflow-hidden">
              {/* Top Gradient Accent Bar */}
              <div className="w-full h-1.5 bg-gradient-to-r from-[#00caff] via-[#0ea5e9] to-[#006783]" />

              {/* Progress + Section Status Strip */}
              <div className="px-4 sm:px-9 pt-4 sm:pt-6 pb-3.5 sm:pb-5 border-b border-outline-variant/20 bg-surface/60">
                <div className="flex items-center justify-between text-[11px] sm:text-xs mb-2">
                  <span className="font-label-sm uppercase tracking-widest text-on-surface-variant font-semibold">
                    Application Progress
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-[#006783]/10 font-mono font-bold text-[#006783]">
                    {isSuccess ? '100%' : `${progress.percent}%`}
                  </span>
                </div>
                <div className="h-1.5 sm:h-2 w-full bg-outline-variant/20 rounded-full overflow-hidden mb-3">
                  <div
                    className="h-full bg-gradient-to-r from-[#006783] via-[#0ea5e9] to-[#00caff] rounded-full transition-all duration-300 ease-out"
                    style={{ width: `${isSuccess ? 100 : progress.percent}%` }}
                  />
                </div>
                <div className="grid grid-cols-4 sm:flex sm:flex-wrap gap-1.5 sm:gap-2">
                  {[
                    { label: '01 Details', short: 'Details', done: progress.detailsDone || isSuccess },
                    { label: '02 Teams', short: 'Teams', done: progress.teamsDone || isSuccess },
                    { label: '03 Resume', short: 'Resume', done: progress.resumeDone || isSuccess },
                    { label: '04 Reason', short: 'Reason', done: progress.reasonDone || isSuccess },
                  ].map((stage) => (
                    <span
                      key={stage.label}
                      className={`inline-flex items-center justify-center gap-1 px-2 sm:px-3 py-1 rounded-full text-[10px] sm:text-[11px] font-mono font-semibold border transition-all ${
                        stage.done
                          ? 'bg-[#006783]/10 border-[#00caff]/50 text-[#006783]'
                          : 'bg-white/70 border-outline-variant/30 text-on-surface-variant'
                      }`}
                    >
                      {stage.done && <Check size={10} strokeWidth={2.5} />}
                      <span className="sm:hidden">{stage.short}</span>
                      <span className="hidden sm:inline">{stage.label}</span>
                    </span>
                  ))}
                </div>
              </div>

              <div className="p-5 sm:p-9">
                {isHiringOpen === false ? (
                  <div className="py-12 px-4 text-center">
                    <div className="w-16 h-16 rounded-full bg-surface-variant flex items-center justify-center mx-auto mb-4 text-on-surface-variant">
                      <Lock size={28} />
                    </div>
                    <h3 className="font-headline-md text-2xl font-bold text-[#001f2a] mb-2">
                      Applications Currently Closed
                    </h3>
                    <p className="font-body-md text-sm text-on-surface-variant max-w-md mx-auto mb-6 leading-relaxed">
                      Core Team recruitment is currently paused. Join our WhatsApp channel or
                      register via CUIMS below to stay updated on upcoming opportunities.
                    </p>
                    <a
                      href={WHATSAPP_CHANNEL_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#006783] text-white font-label-md font-bold uppercase tracking-wider hover:bg-[#004d63] transition-all shadow-md"
                    >
                      Join WhatsApp Channel <ArrowRight size={16} />
                    </a>
                  </div>
                ) : isSuccess ? (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-gradient-to-b from-[#00caff]/10 to-white/60 border border-[#00caff]/35 rounded-3xl p-7 sm:p-9 text-center space-y-5"
                  >
                    <div className="w-16 h-16 bg-[#00caff]/20 rounded-full flex items-center justify-center mx-auto text-[#006783] shadow-sm">
                      <CheckCircle2 size={34} />
                    </div>
                    <div>
                      <h3 className="font-headline-md text-2xl font-bold text-[#006783] mb-2">
                        Application Submitted!
                      </h3>
                      <p className="font-body-sm text-on-surface-variant max-w-md mx-auto leading-relaxed">
                        Your application has been saved. Join the Core Team Recruitment WhatsApp
                        group below for further updates, tasks, and interview schedules.
                      </p>
                    </div>

                    <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
                      <a
                        href={CORE_TEAM_WHATSAPP_GROUP_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-[#25D366] hover:bg-[#1ebe5d] text-white font-label-md font-bold uppercase tracking-wider shadow-md hover:shadow-lg transition-all"
                      >
                        <MessageCircle size={18} /> Join WhatsApp Group <ExternalLink size={15} />
                      </a>
                      <button
                        type="button"
                        onClick={() => setIsSuccess(false)}
                        className="w-full sm:w-auto px-6 py-3.5 rounded-full border border-outline-variant/50 text-on-surface-variant hover:text-[#006783] hover:border-[#006783] font-label-md font-bold uppercase tracking-wider transition-colors cursor-pointer"
                      >
                        Submit Another
                      </button>
                    </div>
                  </motion.div>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-5 sm:space-y-8">
                    {/* ── 01 APPLICANT DETAILS ── */}
                    <div>
                      <div className="flex items-center gap-2 mb-3 sm:mb-4">
                        <span className="px-2 py-0.5 rounded-full bg-[#006783]/10 font-mono text-[11px] sm:text-xs font-bold text-[#006783]">
                          01
                        </span>
                        <h3 className="font-headline-md text-lg sm:text-xl font-bold text-[#001f2a]">
                          Applicant Details
                        </h3>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
                        <div className="md:col-span-2">
                          <label className="block font-label-sm text-[11px] sm:text-xs uppercase tracking-widest text-on-surface-variant mb-1 sm:mb-1.5 ml-1">
                            Full Name
                          </label>
                          <div className="relative">
                            <User className="absolute left-3.5 sm:left-4 top-1/2 -translate-y-1/2 text-on-surface-variant/50 w-4 h-4 sm:w-5 sm:h-5" />
                            <input
                              ref={nameInputRef}
                              type="text"
                              name="name"
                              value={formData.name}
                              onChange={handleFieldChange}
                              required
                              placeholder="e.g. Aarav Sharma"
                              className="w-full bg-surface-variant/50 border border-outline-variant/30 rounded-xl sm:rounded-2xl py-2.5 sm:py-3 pl-10 sm:pl-12 pr-4 text-sm text-on-surface placeholder:text-on-surface-variant/40 focus:outline-none focus:ring-2 focus:ring-[#00caff] focus:bg-white focus:border-transparent transition-all"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block font-label-sm text-[11px] sm:text-xs uppercase tracking-widest text-on-surface-variant mb-1 sm:mb-1.5 ml-1">
                            University UID
                          </label>
                          <div className="relative">
                            <Hash className="absolute left-3.5 sm:left-4 top-1/2 -translate-y-1/2 text-on-surface-variant/50 w-4 h-4 sm:w-5 sm:h-5" />
                            <input
                              type="text"
                              name="uid"
                              value={formData.uid}
                              onChange={handleFieldChange}
                              required
                              placeholder="e.g. 23BCS10234"
                              className="w-full bg-surface-variant/50 border border-outline-variant/30 rounded-xl sm:rounded-2xl py-2.5 sm:py-3 pl-10 sm:pl-12 pr-4 text-sm text-on-surface placeholder:text-on-surface-variant/40 focus:outline-none focus:ring-2 focus:ring-[#00caff] focus:bg-white focus:border-transparent transition-all"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block font-label-sm text-[11px] sm:text-xs uppercase tracking-widest text-on-surface-variant mb-1 sm:mb-1.5 ml-1">
                            Mobile Number
                          </label>
                          <div className="relative">
                            <Phone className="absolute left-3.5 sm:left-4 top-1/2 -translate-y-1/2 text-on-surface-variant/50 w-4 h-4 sm:w-5 sm:h-5" />
                            <input
                              type="tel"
                              name="phone"
                              value={formData.phone}
                              onChange={handleFieldChange}
                              required
                              inputMode="tel"
                              placeholder="e.g. 98765 43210"
                              className="w-full bg-surface-variant/50 border border-outline-variant/30 rounded-xl sm:rounded-2xl py-2.5 sm:py-3 pl-10 sm:pl-12 pr-4 text-sm text-on-surface placeholder:text-on-surface-variant/40 focus:outline-none focus:ring-2 focus:ring-[#00caff] focus:bg-white focus:border-transparent transition-all"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block font-label-sm text-[11px] sm:text-xs uppercase tracking-widest text-on-surface-variant mb-1 sm:mb-1.5 ml-1">
                            Email
                          </label>
                          <div className="relative">
                            <Mail className="absolute left-3.5 sm:left-4 top-1/2 -translate-y-1/2 text-on-surface-variant/50 w-4 h-4 sm:w-5 sm:h-5" />
                            <input
                              type="email"
                              name="email"
                              value={formData.email}
                              onChange={handleFieldChange}
                              required
                              placeholder="alex@cuchd.in"
                              className="w-full bg-surface-variant/50 border border-outline-variant/30 rounded-xl sm:rounded-2xl py-2.5 sm:py-3 pl-10 sm:pl-12 pr-4 text-sm text-on-surface placeholder:text-on-surface-variant/40 focus:outline-none focus:ring-2 focus:ring-[#00caff] focus:bg-white focus:border-transparent transition-all"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block font-label-sm text-[11px] sm:text-xs uppercase tracking-widest text-on-surface-variant mb-1 sm:mb-1.5 ml-1">
                            Degree Pursuing
                          </label>
                          <div className="relative">
                            <GraduationCap className="absolute left-3.5 sm:left-4 top-1/2 -translate-y-1/2 text-on-surface-variant/50 w-4 h-4 sm:w-5 sm:h-5" />
                            <input
                              type="text"
                              name="degree"
                              value={formData.degree}
                              onChange={handleFieldChange}
                              required
                              placeholder="e.g. B.E. CSE"
                              className="w-full bg-surface-variant/50 border border-outline-variant/30 rounded-xl sm:rounded-2xl py-2.5 sm:py-3 pl-10 sm:pl-12 pr-4 text-sm text-on-surface placeholder:text-on-surface-variant/40 focus:outline-none focus:ring-2 focus:ring-[#00caff] focus:bg-white focus:border-transparent transition-all"
                            />
                          </div>
                        </div>

                        <div className="md:col-span-2">
                          <label className="block font-label-sm text-[11px] sm:text-xs uppercase tracking-widest text-on-surface-variant mb-1.5 sm:mb-2 ml-1">
                            Current Year
                          </label>
                          <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
                            {YEAR_OPTIONS.map((yr) => {
                              const isSelected = formData.year === yr.value;
                              return (
                                <motion.button
                                  key={yr.value}
                                  type="button"
                                  whileTap={{ scale: 0.96 }}
                                  onClick={() => {
                                    if (errorMessage) setErrorMessage(null);
                                    setFormData({ ...formData, year: yr.value });
                                  }}
                                  className={`py-2 sm:py-2.5 px-1 sm:px-2 rounded-full text-xs sm:text-sm font-bold border transition-all cursor-pointer ${
                                    isSelected
                                      ? 'bg-gradient-to-r from-[#006783] to-[#005168] text-white border-[#006783] shadow-[0_6px_18px_-4px_rgba(0,103,131,0.45)]'
                                      : 'bg-surface-variant/50 text-on-surface-variant border-outline-variant/30 hover:border-[#00caff] hover:text-[#006783]'
                                  }`}
                                >
                                  {yr.short}
                                </motion.button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* ── 02 PREFERRED TEAMS ── */}
                    <div className="pt-4 sm:pt-6 border-t border-outline-variant/25">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="px-2 py-0.5 rounded-full bg-[#006783]/10 font-mono text-[11px] sm:text-xs font-bold text-[#006783]">
                          02
                        </span>
                        <h3 className="font-headline-md text-lg sm:text-xl font-bold text-[#001f2a]">
                          Preferred Teams
                        </h3>
                      </div>
                      <p className="text-xs sm:text-sm text-on-surface-variant mb-3 sm:mb-4">
                        Select all the Core Team tracks you would like to be considered for.
                      </p>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {TEAM_OPTIONS.map((team) => {
                          const Icon = team.icon;
                          const isSelected = selectedTeams.includes(team.name);
                          return (
                            <motion.button
                              key={team.name}
                              type="button"
                              whileTap={{ scale: 0.98 }}
                              onClick={() => toggleTeam(team.name)}
                              className={`flex items-center justify-between gap-3 px-4 py-3 rounded-2xl text-left border transition-all cursor-pointer ${
                                isSelected
                                  ? 'bg-gradient-to-r from-[#006783] to-[#005168] text-white border-[#006783] shadow-[0_10px_24px_-8px_rgba(0,103,131,0.5)]'
                                  : 'bg-surface-variant/45 text-on-surface border-outline-variant/30 hover:border-[#00caff] hover:bg-white/80'
                              }`}
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <div
                                  className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                                    isSelected
                                      ? 'bg-white/15 text-[#00caff]'
                                      : 'bg-white text-[#006783] border border-outline-variant/20'
                                  }`}
                                >
                                  <Icon size={16} />
                                </div>
                                <div className="min-w-0">
                                  <p className="text-sm font-bold leading-tight truncate">{team.name}</p>
                                  <p
                                    className={`text-[11px] truncate ${
                                      isSelected ? 'text-white/75' : 'text-on-surface-variant/75'
                                    }`}
                                  >
                                    {team.subtitle}
                                  </p>
                                </div>
                              </div>
                              <span
                                className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                                  isSelected
                                    ? 'bg-[#00caff] text-[#001f2a]'
                                    : 'bg-white text-[#006783] border border-outline-variant/30'
                                }`}
                              >
                                {isSelected ? (
                                  <Check size={13} strokeWidth={3} />
                                ) : (
                                  <Plus size={13} />
                                )}
                              </span>
                            </motion.button>
                          );
                        })}
                      </div>
                    </div>

                    {/* ── 03 RESUME ── */}
                    <div className="pt-4 sm:pt-6 border-t border-outline-variant/25">
                      <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3 mb-3 sm:mb-4">
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded-full bg-[#006783]/10 font-mono text-[11px] sm:text-xs font-bold text-[#006783]">
                            03
                          </span>
                          <h3 className="font-headline-md text-lg sm:text-xl font-bold text-[#001f2a]">
                            Resume
                          </h3>
                        </div>

                        <div className="inline-flex rounded-full bg-surface-variant/60 p-1 border border-outline-variant/25">
                          <button
                            type="button"
                            onClick={() => {
                              setResumeMode('upload');
                              setErrorMessage(null);
                            }}
                            className={`px-3 py-1 rounded-full text-[11px] sm:text-xs font-semibold transition-all flex items-center gap-1 cursor-pointer ${
                              resumeMode === 'upload'
                                ? 'bg-[#006783] text-white shadow-sm'
                                : 'text-on-surface-variant hover:text-on-surface'
                            }`}
                          >
                            <Upload size={12} /> Upload
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setResumeMode('link');
                              setErrorMessage(null);
                            }}
                            className={`px-3 py-1 rounded-full text-[11px] sm:text-xs font-semibold transition-all flex items-center gap-1 cursor-pointer ${
                              resumeMode === 'link'
                                ? 'bg-[#006783] text-white shadow-sm'
                                : 'text-on-surface-variant hover:text-on-surface'
                            }`}
                          >
                            <LinkIcon size={12} /> Drive Link
                          </button>
                        </div>
                      </div>

                      {resumeMode === 'upload' ? (
                        resumeFile ? (
                          <div className="flex items-center justify-between gap-3 bg-surface-variant/50 border border-[#00caff]/50 rounded-xl sm:rounded-2xl py-3 px-3.5 sm:px-4">
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-9 h-9 rounded-xl bg-[#006783]/10 text-[#006783] flex items-center justify-center shrink-0">
                                <FileText size={17} />
                              </div>
                              <div className="min-w-0">
                                <p className="text-xs sm:text-sm font-medium text-on-surface truncate">
                                  {resumeFile.name}
                                </p>
                                <p className="text-[11px] sm:text-xs text-on-surface-variant">
                                  {(resumeFile.size / (1024 * 1024)).toFixed(2)} MB
                                </p>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => setResumeFile(null)}
                              className="p-1.5 text-on-surface-variant hover:text-red-500 rounded-xl hover:bg-red-500/10 transition-colors shrink-0 cursor-pointer"
                              title="Remove file"
                            >
                              <X size={17} />
                            </button>
                          </div>
                        ) : (
                          <label
                            onDragOver={(e) => {
                              e.preventDefault();
                              setIsDraggingFile(true);
                            }}
                            onDragLeave={() => setIsDraggingFile(false)}
                            onDrop={handleResumeDrop}
                            className={`flex flex-col items-center justify-center gap-1 w-full border border-dashed rounded-xl sm:rounded-2xl py-4 sm:py-6 px-4 cursor-pointer transition-all text-center ${
                              isDraggingFile
                                ? 'bg-[#00caff]/10 border-[#00caff] scale-[1.01]'
                                : 'bg-surface-variant/45 border-outline-variant/60 hover:border-[#00caff] hover:bg-white/75'
                            }`}
                          >
                            <div className="w-9 h-9 rounded-xl bg-[#006783]/10 text-[#006783] flex items-center justify-center mb-0.5">
                              <Upload className="w-4 h-4 sm:w-5 sm:h-5" />
                            </div>
                            <span className="text-xs sm:text-sm font-semibold text-on-surface">
                              {isDraggingFile
                                ? 'Drop your resume here'
                                : 'Tap or drop to upload resume'}
                            </span>
                            <span className="text-[11px] sm:text-xs text-on-surface-variant">
                              PDF, DOC, or DOCX (Max 5MB)
                            </span>
                            <input
                              type="file"
                              accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                              onChange={handleResumeFileChange}
                              className="hidden"
                            />
                          </label>
                        )
                      ) : (
                        <div className="relative">
                          <LinkIcon className="absolute left-3.5 sm:left-4 top-1/2 -translate-y-1/2 text-on-surface-variant/50 w-4 h-4 sm:w-5 sm:h-5" />
                          <input
                            type="url"
                            name="resume"
                            value={formData.resume}
                            onChange={handleFieldChange}
                            placeholder="https://drive.google.com/..."
                            className="w-full bg-surface-variant/50 border border-outline-variant/30 rounded-xl sm:rounded-2xl py-2.5 sm:py-3 pl-10 sm:pl-12 pr-4 text-sm text-on-surface placeholder:text-on-surface-variant/40 focus:outline-none focus:ring-2 focus:ring-[#00caff] focus:bg-white focus:border-transparent transition-all"
                          />
                        </div>
                      )}
                    </div>

                    {/* ── 04 STATEMENT OF PURPOSE ── */}
                    <div className="pt-4 sm:pt-6 border-t border-outline-variant/25">
                      <div className="flex items-center gap-2 mb-2.5 sm:mb-3">
                        <span className="px-2 py-0.5 rounded-full bg-[#006783]/10 font-mono text-[11px] sm:text-xs font-bold text-[#006783]">
                          04
                        </span>
                        <h3 className="font-headline-md text-lg sm:text-xl font-bold text-[#001f2a]">
                          Reason to Join
                        </h3>
                      </div>

                      <textarea
                        name="reason"
                        value={formData.reason}
                        onChange={handleFieldChange}
                        required
                        rows={3}
                        placeholder="Why do you want to join the ADC Core Team, and what skills or experience do you bring?"
                        className="w-full bg-surface-variant/50 border border-outline-variant/30 rounded-xl sm:rounded-2xl py-2.5 sm:py-3.5 px-3.5 sm:px-4 text-sm text-on-surface placeholder:text-on-surface-variant/40 focus:outline-none focus:ring-2 focus:ring-[#00caff] focus:bg-white focus:border-transparent transition-all resize-y"
                      />
                    </div>

                    {errorMessage && (
                      <div className="bg-red-500/10 border border-red-500/30 text-red-600 rounded-xl sm:rounded-2xl px-4 py-2.5 text-xs sm:text-sm font-medium">
                        {errorMessage}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={isSubmitting || isHiringOpen === null}
                      className="w-full bg-gradient-to-r from-[#006783] via-[#007797] to-[#005168] text-white py-3.5 sm:py-4 rounded-xl sm:rounded-2xl font-label-md font-bold text-xs sm:text-sm uppercase tracking-widest hover:shadow-[0_12px_30px_-6px_rgba(0,202,255,0.45)] hover:-translate-y-0.5 active:scale-[0.99] transition-all flex items-center justify-center gap-2 shadow-lg cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed"
                    >
                      {isSubmitting ? (
                        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      ) : (
                        <>
                          Submit Application <Send size={18} />
                        </>
                      )}
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── CUIMS REGISTRATION PROCESS ── */}
      <div className="relative z-10 px-4 sm:px-6 max-w-6xl mx-auto">
        <div className="rounded-3xl sm:rounded-[2.5rem] bg-gradient-to-br from-[#001f2a] via-[#003c52] to-[#006783] text-white p-6 sm:p-10 md:p-12 mb-6 sm:mb-10 shadow-[0_20px_60px_-15px_rgba(0,103,131,0.35)] relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-[#00caff]/20 blur-3xl"
          />
          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-6">
            <div>
              <span className="inline-block font-label-sm text-[10px] sm:text-xs font-bold uppercase tracking-[0.2em] text-[#00caff] mb-1.5 sm:mb-2">
                Official University Registration
              </span>
              <h2 className="text-2xl sm:text-3xl md:text-5xl font-headline-lg font-bold tracking-tight mb-2 sm:mb-3">
                HOW TO JOIN VIA CUIMS
              </h2>
              <p className="text-white/80 font-body-lg text-xs sm:text-base max-w-2xl">
                Follow the official student portal step-by-step guide to register for Alexa
                Developers Community on university records.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <a
                href={CUIMS_PORTAL_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="px-5 py-3 sm:px-7 sm:py-3.5 rounded-full bg-[#00caff] hover:bg-[#3ad7ff] text-[#001f2a] font-label-md font-bold uppercase tracking-wider text-xs sm:text-sm flex items-center gap-2 transition-all shadow-lg"
              >
                Open CUIMS Portal <ExternalLink size={15} />
              </a>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-5">
          {cuimsSteps.map((s) => (
            <div
              key={s.step}
              className="glass-card rounded-2xl sm:rounded-3xl p-4 sm:p-6 border border-white/70 hover:border-[#00caff]/50 transition-all duration-300 shadow-sm flex items-start gap-3 sm:gap-4"
            >
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-gradient-to-br from-[#006783] to-[#004d63] text-white font-mono text-xs sm:text-base font-bold flex items-center justify-center shrink-0 shadow-md">
                {s.step}
              </div>
              <div>
                <h4 className="font-headline-md text-sm sm:text-lg font-bold text-on-surface mb-0.5 sm:mb-1">
                  {s.title}
                </h4>
                <p className="text-on-surface-variant text-xs sm:text-sm leading-relaxed">
                  {s.desc}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default Join;
