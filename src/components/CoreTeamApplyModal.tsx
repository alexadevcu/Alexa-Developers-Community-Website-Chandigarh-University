import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Send, Mail, BookOpen, Link as LinkIcon, Users, FileText, Hash, Upload, Lock, MessageCircle, ExternalLink, User, Phone } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { isValidEmail } from '../lib/utils';

const CORE_TEAM_WHATSAPP_GROUP_URL = 'https://chat.whatsapp.com/LtMJs4W6NLHHsKrtXfAJLP';

const MAX_RESUME_SIZE_BYTES = 5 * 1024 * 1024; // 5MB
const ALLOWED_RESUME_EXTENSIONS = ['pdf', 'doc', 'docx'];
const ALLOWED_RESUME_MIME_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
];

interface CoreTeamApplyModalProps {
  isOpen: boolean;
  onClose: () => void;
  isHiringOpen?: boolean;
}

const CoreTeamApplyModal: React.FC<CoreTeamApplyModalProps> = ({ isOpen, onClose, isHiringOpen = true }) => {
  const [formData, setFormData] = useState({ 
    name: '',
    uid: '', 
    phone: '',
    email: '', 
    year: '',
    degree: '',
    resume: '',
    team: '',
    reason: ''
  });
  const [resumeMode, setResumeMode] = useState<'upload' | 'link'>('upload');
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleResumeFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMessage(null);
    const file = e.target.files?.[0];
    if (!file) return;

    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    const isAllowedExt = ALLOWED_RESUME_EXTENSIONS.includes(ext);
    const isAllowedMime = !file.type || ALLOWED_RESUME_MIME_TYPES.includes(file.type);

    if (!isAllowedExt || !isAllowedMime) {
      setErrorMessage("Please upload a PDF, DOC, or DOCX resume file.");
      e.target.value = '';
      return;
    }

    if (file.size > MAX_RESUME_SIZE_BYTES) {
      setErrorMessage("Resume file size must be 5MB or smaller.");
      e.target.value = '';
      return;
    }

    setResumeFile(file);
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

  const isValidHttpUrl = (value: string): boolean => {
    try {
      const parsed = new URL(value);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
      return false;
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!formData.name.trim()) {
      setErrorMessage("Please enter your full name.");
      return;
    }

    const phoneDigits = formData.phone.replace(/\D/g, '');
    if (phoneDigits.length < 10 || phoneDigits.length > 15) {
      setErrorMessage("Please enter a valid 10 to 15 digit mobile number.");
      return;
    }
    
    if (!isValidEmail(formData.email)) {
      setErrorMessage("Please enter a valid, complete email address (e.g. name@example.com or student@cuchd.in).");
      return;
    }

    if (resumeMode === 'upload' && !resumeFile) {
      setErrorMessage("Please upload your resume file (PDF, DOC, or DOCX) or switch to Google Drive Link.");
      return;
    }

    if (resumeMode === 'link' && !isValidHttpUrl(formData.resume.trim())) {
      setErrorMessage("Please provide a valid http:// or https:// resume link.");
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
        setErrorMessage("Core Team applications are currently closed.");
        return;
      }

      let resumeUrl = formData.resume.trim();
      if (resumeMode === 'upload' && resumeFile) {
        resumeUrl = await uploadResumeFile(resumeFile, formData.uid);
      }

      const { error: supabaseError } = await supabase
        .from('core_team_applications')
        .insert([{
          name: formData.name.trim(),
          uid: formData.uid.trim(),
          phone: formData.phone.trim(),
          email: formData.email.trim(),
          year: formData.year.trim(),
          degree: formData.degree.trim(),
          resume: resumeUrl,
          team: formData.team.trim(),
          reason: formData.reason.trim()
        }]);

      if (supabaseError) {
        console.error("Failed to save application to backend:", supabaseError);
        setIsSubmitting(false);
        setErrorMessage(supabaseError.message || "Failed to save application. Please try again.");
        return;
      }

      setIsSubmitting(false);
      setIsSuccess(true);
      setErrorMessage(null);
      setResumeFile(null);
      setResumeMode('upload');
      setFormData({ name: '', uid: '', phone: '', email: '', year: '', degree: '', resume: '', team: '', reason: '' });
    } catch (error: unknown) {
      console.error("Error submitting application:", error);
      setIsSubmitting(false);
      const message = error instanceof Error ? error.message : "Something went wrong! Please try again later.";
      setErrorMessage(message);
    }
  };

  const handleClose = () => {
    setIsSuccess(false);
    setErrorMessage(null);
    onClose();
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    if (errorMessage) setErrorMessage(null);
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleClose}
            className="absolute inset-0 bg-[#001f2a]/60 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ type: "spring", duration: 0.5, bounce: 0.3 }}
            className="relative w-full max-w-2xl bg-surface/95 backdrop-blur-xl border border-white/20 rounded-[2rem] md:rounded-[2.5rem] shadow-[0_20px_60px_-15px_rgba(0,103,131,0.3)] overflow-hidden max-h-[92vh] overflow-y-auto no-scrollbar"
          >
            <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-[#00caff] to-[#006783]" />
            
            <button
              onClick={handleClose}
              className="absolute top-5 right-5 p-2 text-on-surface-variant hover:text-on-surface hover:bg-black/5 rounded-full transition-colors z-10"
            >
              <X size={22} />
            </button>

            <div className="p-6 md:p-8">
              <h2 className="font-headline-xl text-2xl md:text-3xl text-on-surface mb-1">Apply for Core Team</h2>
              <p className="font-body-md text-sm text-on-surface-variant mb-5">
                Ready to architect operations and lead the community? Submit your application below.
              </p>

              {!isHiringOpen ? (
                <div className="bg-slate-100 border border-slate-200 rounded-2xl p-6 text-center">
                  <div className="w-16 h-16 bg-slate-200 rounded-full flex items-center justify-center mx-auto mb-4 text-slate-600">
                    <Lock size={30} />
                  </div>
                  <h3 className="font-headline-md text-xl text-on-surface mb-2">Applications Currently Closed</h3>
                  <p className="font-body-sm text-on-surface-variant">
                    Core Team hiring is currently turned off. Please check back later for the next recruitment cycle.
                  </p>
                </div>
              ) : isSuccess ? (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-[#00caff]/10 border border-[#00caff]/30 rounded-2xl p-6 md:p-8 text-center space-y-5"
                >
                  <div className="w-16 h-16 bg-[#00caff]/20 rounded-full flex items-center justify-center mx-auto text-[#006783]">
                    <Send size={32} />
                  </div>
                  <div>
                    <h3 className="font-headline-md text-xl text-[#006783] mb-2">Application Submitted!</h3>
                    <p className="font-body-sm text-on-surface-variant">
                      Your application has been saved. Join the Core Team Recruitment WhatsApp group below for further updates, tasks, and interview schedules.
                    </p>
                  </div>

                  <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
                    <a
                      href={CORE_TEAM_WHATSAPP_GROUP_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-[#25D366] hover:bg-[#1ebe5d] text-white font-label-md font-bold uppercase tracking-wider shadow-md hover:shadow-lg transition-all"
                    >
                      <MessageCircle size={18} /> Join WhatsApp Group <ExternalLink size={15} />
                    </a>
                    <button
                      type="button"
                      onClick={handleClose}
                      className="w-full sm:w-auto px-6 py-3.5 rounded-2xl border border-outline-variant/40 text-on-surface-variant hover:text-on-surface hover:bg-black/5 font-label-md font-bold uppercase tracking-wider transition-colors"
                    >
                      Done
                    </button>
                  </div>
                </motion.div>
              ) : (
                <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block font-label-sm uppercase tracking-widest text-on-surface-variant mb-1.5 ml-1">Full Name</label>
                    <div className="relative">
                      <User className="absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant/50 w-5 h-5" />
                      <input
                        type="text"
                        name="name"
                        value={formData.name}
                        onChange={handleChange}
                        required
                        placeholder="e.g. Aarav Sharma"
                        className="w-full bg-surface-variant/50 border border-outline-variant/30 rounded-2xl py-2.5 pl-12 pr-4 text-on-surface placeholder:text-on-surface-variant/40 focus:outline-none focus:ring-2 focus:ring-[#00caff] focus:border-transparent transition-all"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-label-sm uppercase tracking-widest text-on-surface-variant mb-1.5 ml-1">UID</label>
                    <div className="relative">
                      <Hash className="absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant/50 w-5 h-5" />
                      <input
                        type="text"
                        name="uid"
                        value={formData.uid}
                        onChange={handleChange}
                        required
                        placeholder="e.g. 21BCSXXXX"
                        className="w-full bg-surface-variant/50 border border-outline-variant/30 rounded-2xl py-2.5 pl-12 pr-4 text-on-surface placeholder:text-on-surface-variant/40 focus:outline-none focus:ring-2 focus:ring-[#00caff] focus:border-transparent transition-all"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-label-sm uppercase tracking-widest text-on-surface-variant mb-1.5 ml-1">Mobile Number</label>
                    <div className="relative">
                      <Phone className="absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant/50 w-5 h-5" />
                      <input
                        type="tel"
                        name="phone"
                        value={formData.phone}
                        onChange={handleChange}
                        required
                        placeholder="e.g. 98765 43210"
                        className="w-full bg-surface-variant/50 border border-outline-variant/30 rounded-2xl py-2.5 pl-12 pr-4 text-on-surface placeholder:text-on-surface-variant/40 focus:outline-none focus:ring-2 focus:ring-[#00caff] focus:border-transparent transition-all"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-label-sm uppercase tracking-widest text-on-surface-variant mb-1.5 ml-1">Email</label>
                    <div className="relative">
                      <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant/50 w-5 h-5" />
                      <input
                        type="email"
                        name="email"
                        value={formData.email}
                        onChange={handleChange}
                        required
                        pattern="[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}"
                        title="Please enter a valid email address (e.g. name@example.com or student@cuchd.in)"
                        placeholder="alex@example.com"
                        className="w-full bg-surface-variant/50 border border-outline-variant/30 rounded-2xl py-2.5 pl-12 pr-4 text-on-surface placeholder:text-on-surface-variant/40 focus:outline-none focus:ring-2 focus:ring-[#00caff] focus:border-transparent transition-all"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-label-sm uppercase tracking-widest text-on-surface-variant mb-1.5 ml-1">Current Year</label>
                    <div className="relative">
                      <BookOpen className="absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant/50 w-5 h-5" />
                      <select
                        name="year"
                        value={formData.year}
                        onChange={handleChange}
                        required
                        className="w-full bg-surface-variant/50 border border-outline-variant/30 rounded-2xl py-2.5 pl-12 pr-4 text-on-surface focus:outline-none focus:ring-2 focus:ring-[#00caff] focus:border-transparent transition-all appearance-none"
                      >
                        <option value="" disabled>Select Year</option>
                        <option value="1st Year">1st Year</option>
                        <option value="2nd Year">2nd Year</option>
                        <option value="3rd Year">3rd Year</option>
                        <option value="4th Year">4th Year</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block font-label-sm uppercase tracking-widest text-on-surface-variant mb-1.5 ml-1">Degree Pursuing</label>
                    <div className="relative">
                      <FileText className="absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant/50 w-5 h-5" />
                      <input
                        type="text"
                        name="degree"
                        value={formData.degree}
                        onChange={handleChange}
                        required
                        placeholder="e.g. B.E. CSE"
                        className="w-full bg-surface-variant/50 border border-outline-variant/30 rounded-2xl py-2.5 pl-12 pr-4 text-on-surface placeholder:text-on-surface-variant/40 focus:outline-none focus:ring-2 focus:ring-[#00caff] focus:border-transparent transition-all"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-label-sm uppercase tracking-widest text-on-surface-variant mb-1.5 ml-1">Team you want to join</label>
                    <div className="relative">
                      <Users className="absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant/50 w-5 h-5" />
                      <select
                        name="team"
                        value={formData.team}
                        onChange={handleChange}
                        required
                        className="w-full bg-surface-variant/50 border border-outline-variant/30 rounded-2xl py-2.5 pl-12 pr-4 text-on-surface focus:outline-none focus:ring-2 focus:ring-[#00caff] focus:border-transparent transition-all appearance-none"
                      >
                        <option value="" disabled>Select a team</option>
                        <option value="Tech Team">Tech Team</option>
                        <option value="Design Team">Design Team</option>
                        <option value="Management Team">Management Team</option>
                        <option value="Content Team">Content/Social Media Team</option>
                        <option value="Anchor Team">Anchor Team</option>
                      </select>
                    </div>
                  </div>

                  <div className="md:col-span-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5 ml-1">
                      <label className="block font-label-sm uppercase tracking-widest text-on-surface-variant">
                        Resume
                      </label>
                      <div className="inline-flex rounded-xl bg-surface-variant/60 p-1 border border-outline-variant/20">
                        <button
                          type="button"
                          onClick={() => {
                            setResumeMode('upload');
                            setErrorMessage(null);
                          }}
                          className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${
                            resumeMode === 'upload'
                              ? 'bg-[#006783] text-white shadow-sm'
                              : 'text-on-surface-variant hover:text-on-surface'
                          }`}
                        >
                          <Upload size={13} /> Upload File
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setResumeMode('link');
                            setErrorMessage(null);
                          }}
                          className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${
                            resumeMode === 'link'
                              ? 'bg-[#006783] text-white shadow-sm'
                              : 'text-on-surface-variant hover:text-on-surface'
                          }`}
                        >
                          <LinkIcon size={13} /> Drive Link
                        </button>
                      </div>
                    </div>

                    {resumeMode === 'upload' ? (
                      resumeFile ? (
                        <div className="flex items-center justify-between gap-3 bg-surface-variant/50 border border-[#00caff]/40 rounded-2xl py-3 px-4">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-9 h-9 rounded-xl bg-[#006783]/10 text-[#006783] flex items-center justify-center shrink-0">
                              <FileText size={18} />
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-on-surface truncate">{resumeFile.name}</p>
                              <p className="text-xs text-on-surface-variant">
                                {(resumeFile.size / (1024 * 1024)).toFixed(2)} MB
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setResumeFile(null)}
                            className="p-1.5 text-on-surface-variant hover:text-red-500 rounded-lg hover:bg-red-500/10 transition-colors shrink-0"
                            title="Remove file"
                          >
                            <X size={18} />
                          </button>
                        </div>
                      ) : (
                        <label className="flex flex-col items-center justify-center gap-1 w-full bg-surface-variant/50 border border-dashed border-outline-variant/50 hover:border-[#00caff] rounded-2xl py-3 px-4 cursor-pointer transition-all text-center">
                          <Upload className="w-4 h-4 text-[#006783]" />
                          <span className="text-sm font-medium text-on-surface">
                            Click to upload resume
                          </span>
                          <span className="text-xs text-on-surface-variant">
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
                        <LinkIcon className="absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant/50 w-5 h-5" />
                        <input
                          type="url"
                          name="resume"
                          value={formData.resume}
                          onChange={handleChange}
                          required={resumeMode === 'link'}
                          placeholder="https://drive.google.com/..."
                          className="w-full bg-surface-variant/50 border border-outline-variant/30 rounded-2xl py-2.5 pl-12 pr-4 text-on-surface placeholder:text-on-surface-variant/40 focus:outline-none focus:ring-2 focus:ring-[#00caff] focus:border-transparent transition-all"
                        />
                      </div>
                    )}
                  </div>

                  <div className="md:col-span-2">
                    <label className="block font-label-sm uppercase tracking-widest text-on-surface-variant mb-1.5 ml-1">Reason to Join</label>
                    <div className="relative">
                      <textarea
                        name="reason"
                        value={formData.reason}
                        onChange={handleChange}
                        required
                        placeholder="Why do you want to join this team?"
                        rows={2}
                        className="w-full bg-surface-variant/50 border border-outline-variant/30 rounded-2xl py-3 px-4 text-on-surface placeholder:text-on-surface-variant/40 focus:outline-none focus:ring-2 focus:ring-[#00caff] focus:border-transparent transition-all resize-none"
                      />
                    </div>
                  </div>

                  {errorMessage && (
                    <div className="md:col-span-2 bg-red-500/10 border border-red-500/30 text-red-600 rounded-2xl px-4 py-3 text-sm font-medium">
                      {errorMessage}
                    </div>
                  )}

                  <div className="md:col-span-2 mt-1">
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full bg-[#006783] text-white py-3.5 rounded-2xl font-label-md uppercase tracking-widest hover:bg-[#004d63] active:scale-[0.98] transition-all flex items-center justify-center gap-2 shadow-md hover:shadow-lg disabled:opacity-70 disabled:cursor-not-allowed"
                    >
                      {isSubmitting ? (
                        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      ) : (
                        <>
                          Submit Application <Send size={18} />
                        </>
                      )}
                    </button>
                    <p className="text-center text-xs text-on-surface-variant mt-3 flex items-center justify-center gap-1.5">
                      <MessageCircle size={14} className="text-[#25D366]" />
                      Join the Core Team Recruitment WhatsApp group right after submitting.
                    </p>
                  </div>
                </form>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export default CoreTeamApplyModal;
