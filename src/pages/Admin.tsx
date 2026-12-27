import React, { memo, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import toast, { Toaster } from 'react-hot-toast';
import {
  Plus, Trash2, Image as ImageIcon, Calendar, Edit3, X, CheckCircle2,
  Activity, LayoutDashboard, Clock, LogOut, Users, Link as LinkIcon, UserCircle, Archive, Pin, History,
  Award, Globe, Upload, Zap, ClipboardList, Download, ExternalLink, Mail, Phone, Send
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { fetchDriveFolderImages } from '../lib/driveExtractor';
import { getEventWebsite, getEventWebsiteLabel, getCleanDescription } from '../lib/utils';

// ─── Types ───────────────────────────────────────────────────────────────────
interface Event {
  id: string; name: string; type: string; description: string;
  partnerships: string; event_date: string; registration_link: string;
  poster_url: string; status: 'upcoming' | 'completed'; is_registration_open: boolean;
  gallery_urls?: string | null;
  end_date?: string | null;
  is_archived?: boolean;
  is_pinned?: boolean;
  venue?: string | null;
  why_participate?: string | null;
  eligibility?: string | null;
  rules_guidelines?: string | null;
  show_external_website?: boolean;
  website_url?: string | null;
  website_label?: string | null;
}

interface Member {
  id: string; name: string; role: string;
  role_category: 'president' | 'vice_president' | 'community_manager' | 'lead' | 'member';
  batch_year: string; is_current: boolean; photo_url: string | null;
  linkedin_url: string | null; instagram_url?: string | null; email?: string | null;
  bio: string | null; order_index: number;
}

interface HallOfFameEntry {
  id: string;
  member_name: string;
  event_name: string;
  photo_url: string | null;
  category: 'achievement' | 'representation';
  order_index: number;
  created_at?: string;
}

interface LegacyMember {
  id: string;
  name: string;
  role: 'President' | 'Vice President';
  tenure: string;
  company: string;
  company_role: string;
  location: string;
  photo_url?: string | null;
  linkedin_url?: string | null;
  quote?: string | null;
  bio: string;
  key_contributions: string;
  order_index: number;
  created_at?: string;
}

interface Sponsor {
  id: string;
  name: string;
  logo_url: string;
  website_url?: string | null;
  order_index: number;
  created_at?: string;
}

interface CoreTeamApplication {
  id: string;
  name?: string | null;
  uid: string;
  phone?: string | null;
  email: string;
  year: string;
  degree: string;
  resume: string;
  team: string;
  reason: string;
  status?: string | null;
  created_at?: string;
}

// ─── Drive link → embed URL ──────────────────────────────────────────────────
const toDirectImageUrl = (url: string | null, width = 400): string | null => {
  if (!url) return null;
  const match = url.match(/\/d\/([a-zA-Z0-9_-]+)/) || url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (match) return `https://lh3.googleusercontent.com/d/${match[1]}=w${width}`;
  return url;
};

const ROLE_CATEGORIES = [
  { value: 'president', label: 'President' },
  { value: 'vice_president', label: 'Vice President' },
  { value: 'community_manager', label: 'Community Manager' },
  { value: 'lead', label: 'Lead' },
  { value: 'member', label: 'Member' },
];

// ─── Member Avatar Helper ─────────────────────────────────────────────────────
const MemberAvatar: React.FC<{ url: string | null; name: string; size?: string }> = memo(({ url, name, size = 'w-14 h-14' }) => {
  const imgUrl = toDirectImageUrl(url, 160);
  return (
    <div className={`${size} rounded-full overflow-hidden bg-slate-100 border border-slate-200 flex-shrink-0`}>
      {imgUrl ? (
        <img key={imgUrl} src={imgUrl} alt={name} className="w-full h-full object-cover"
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={(e) => { 
            const img = e.currentTarget;
            const match = url?.match(/\/d\/([a-zA-Z0-9_-]+)/) || url?.match(/[?&]id=([a-zA-Z0-9_-]+)/);
            const fallback = match ? `https://drive.google.com/thumbnail?id=${match[1]}&sz=w300` : null;
            if (fallback && img.src !== fallback) {
              img.src = fallback;
            } else {
              img.style.display = 'none';
              img.nextElementSibling?.classList.remove('hidden');
            }
          }} />
      ) : null}
      <div className={`${imgUrl ? 'hidden' : ''} w-full h-full flex items-center justify-center`}>
        <UserCircle size={28} className="text-slate-300" />
      </div>
    </div>
  );
});

const FALLBACK_EVENT_POSTER = 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?q=80&w=400';

interface EventAdminCardProps {
  event: Event;
  onToggleRegistration: (id: string, currentStatus: boolean) => void;
  onTogglePin: (id: string, currentStatus: boolean) => void;
  onToggleArchive: (id: string, currentStatus: boolean) => void;
  onEdit: (event: Event) => void;
  onDelete: (id: string) => void;
}

const EventAdminCard: React.FC<EventAdminCardProps> = memo(({
  event,
  onToggleRegistration,
  onTogglePin,
  onToggleArchive,
  onEdit,
  onDelete,
}) => {
  const posterSrc = toDirectImageUrl(event.poster_url, 400) || FALLBACK_EVENT_POSTER;
  const websiteUrl = getEventWebsite(event);
  const startDateText = useMemo(() => new Date(event.event_date).toLocaleDateString(), [event.event_date]);
  const endDateText = useMemo(() => (event.end_date ? new Date(event.end_date).toLocaleDateString() : null), [event.end_date]);
  const regOpen = event.status === 'upcoming' && (event.is_registration_open ?? true);

  return (
    <div className="bg-white rounded-2xl overflow-hidden border border-slate-200 shadow-sm hover:shadow-md transition-shadow flex flex-col">
      <div className="relative h-44 bg-slate-100">
        <img
          src={posterSrc}
          alt={event.name}
          loading="lazy"
          decoding="async"
          fetchPriority="low"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
        <div className="absolute top-2.5 left-2.5 flex gap-2">
          <span className={`px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest rounded ${event.status === 'upcoming' ? 'bg-emerald-500 text-white' : 'bg-slate-700 text-white'}`}>
            {event.status}
          </span>
          <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest rounded bg-white text-[#0ea5e9]">
            {event.type}
          </span>
        </div>
        <div className="absolute top-2.5 right-2.5 flex gap-2">
          {event.is_pinned && <span className="p-1 rounded bg-amber-100 text-amber-700"><Pin size={12} className="fill-amber-700" /></span>}
          {event.is_archived && <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest rounded bg-red-100 text-red-700">Archived</span>}
        </div>
      </div>
      <div className="p-4 flex-grow flex flex-col">
        <h3 className="font-display text-lg font-bold text-slate-800 mb-1 line-clamp-1">{event.name}</h3>
        <div className="flex flex-wrap items-center gap-2 text-slate-400 text-xs mb-4">
          <div className="flex items-center gap-1">
            <Calendar size={12} className="text-[#0ea5e9]" />
            {startDateText}
          </div>
          {endDateText && (
            <>
              <span>-</span>
              <div className="flex items-center gap-1">{endDateText}</div>
            </>
          )}
        </div>
        <div className="mt-auto pt-3 border-t border-slate-100 flex items-center justify-between">
          <button
            onClick={() => onToggleRegistration(event.id, event.is_registration_open ?? true)}
            className={`text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded flex items-center gap-1 transition-colors ${
              regOpen
                ? 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100'
                : 'text-red-700 bg-red-50 hover:bg-red-100'
            }`}
          >
            <CheckCircle2 size={11} />
            {regOpen ? 'Reg Open' : 'Reg Closed'}
          </button>
          <div className="flex gap-1 items-center">
            {websiteUrl && (
              <a
                href={websiteUrl}
                target="_blank"
                rel="noreferrer"
                className="p-1.5 rounded text-slate-400 hover:text-[#0ea5e9] hover:bg-sky-50 transition-colors"
                title="Visit Event Website"
              >
                <Globe size={16} />
              </a>
            )}
            <button
              onClick={() => onTogglePin(event.id, event.is_pinned ?? false)}
              className={`p-1.5 rounded transition-colors ${event.is_pinned ? 'text-amber-500 bg-amber-50' : 'text-slate-400 hover:text-amber-500 hover:bg-slate-50'}`}
              title="Toggle Pin"
            >
              <Pin size={16} />
            </button>
            <button
              onClick={() => onToggleArchive(event.id, event.is_archived ?? false)}
              className={`p-1.5 rounded transition-colors ${event.is_archived ? 'text-red-500 bg-red-50' : 'text-slate-400 hover:text-red-500 hover:bg-slate-50'}`}
              title="Toggle Archive"
            >
              <Archive size={16} />
            </button>
            <button onClick={() => onEdit(event)} className="text-slate-400 hover:text-[#0ea5e9] p-1.5 rounded hover:bg-slate-50 transition-colors" title="Edit Event">
              <Edit3 size={16} />
            </button>
            <button onClick={() => onDelete(event.id)} className="text-slate-400 hover:text-red-500 p-1.5 rounded hover:bg-slate-50 transition-colors" title="Delete Event">
              <Trash2 size={16} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
});

// ─────────────────────────────────────────────────────────────────────────────
const Admin: React.FC = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'events' | 'team' | 'legacy' | 'hall_of_fame' | 'sponsors' | 'applications'>('events');
  const loadedTabsRef = useRef<Set<string>>(new Set());
  const [applicationsLoaded, setApplicationsLoaded] = useState(false);

  // ── Auth ──
  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate('/admin/login');
  };

  // ══════════════════════════════════════════════════════════════════════
  //  EVENTS STATE & LOGIC
  // ══════════════════════════════════════════════════════════════════════
  const [events, setEvents] = useState<Event[]>([]);
  const [eventsLoading, setEventsLoading] = useState(true);
  const [eventsSearchTerm, setEventsSearchTerm] = useState('');
  const deferredEventsSearch = useDeferredValue(eventsSearchTerm);
  const [eventsStatusFilter, setEventsStatusFilter] = useState<'all' | 'upcoming' | 'completed' | 'archived'>('all');
  const [eventsSortBy, setEventsSortBy] = useState<'date_desc' | 'date_asc' | 'name'>('date_desc');
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isEventDetailsLoading, setIsEventDetailsLoading] = useState(false);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [eventForm, setEventForm] = useState<Partial<Event>>({ status: 'upcoming', is_registration_open: true, is_archived: false, is_pinned: false });
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [visibleEventsCount, setVisibleEventsCount] = useState(12);
  const activeEditEventIdRef = useRef<string | null>(null);

  const filteredAndSortedEvents = useMemo(() => {
    let result = events;
    if (deferredEventsSearch) {
      const lowerQuery = deferredEventsSearch.toLowerCase();
      result = result.filter(e => 
        e.name.toLowerCase().includes(lowerQuery) || 
        (e.type && e.type.toLowerCase().includes(lowerQuery)) ||
        (e.venue && e.venue.toLowerCase().includes(lowerQuery))
      );
    }
    if (eventsStatusFilter !== 'all') {
      if (eventsStatusFilter === 'archived') {
        result = result.filter(e => e.is_archived);
      } else {
        result = result.filter(e => e.status === eventsStatusFilter && !e.is_archived);
      }
    }
    if (eventsSortBy === 'name') {
      return [...result].sort((a, b) => a.name.localeCompare(b.name));
    }
    const timestamps = new Map<string, number>();
    result.forEach(e => timestamps.set(e.id, Date.parse(e.event_date) || 0));
    return [...result].sort((a, b) => {
      const tA = timestamps.get(a.id) ?? 0;
      const tB = timestamps.get(b.id) ?? 0;
      return eventsSortBy === 'date_desc' ? tB - tA : tA - tB;
    });
  }, [events, deferredEventsSearch, eventsStatusFilter, eventsSortBy]);

  const visibleEvents = useMemo(
    () => filteredAndSortedEvents.slice(0, visibleEventsCount),
    [filteredAndSortedEvents, visibleEventsCount]
  );

  const fetchEvents = async () => {
    setEventsLoading(true);
    const listColumns =
      'id, name, type, event_date, end_date, poster_url, status, is_registration_open, is_archived, is_pinned, venue, website_url, website_label, show_external_website, description';
    let { data, error } = await supabase
      .from('events')
      .select(listColumns)
      .order('created_at', { ascending: false })
      .limit(500);

    if (error && (error.message.includes('website_url') || error.message.includes('website_label') || error.message.includes('show_external_website'))) {
      const fallback = await supabase
        .from('events')
        .select('id, name, type, event_date, end_date, poster_url, status, is_registration_open, is_archived, is_pinned, venue, description')
        .order('created_at', { ascending: false })
        .limit(500);
      data = fallback.data as typeof data;
      error = fallback.error;
    }

    if (!error && data) setEvents(data as Event[]);
    setEventsLoading(false);
  };

  const resetEventForm = () => {
    activeEditEventIdRef.current = null;
    setEventForm({ status: 'upcoming', is_registration_open: true, is_archived: false, is_pinned: false, website_url: '', website_label: '' });
    setSelectedFile(null); setPreviewUrl(null); setEditingEventId(null); setIsEventDetailsLoading(false);
  };

  const handleEventEdit = useCallback(async (event: Event) => {
    const mapEventToForm = (src: Event) => {
      const extractedWebsite = getEventWebsite(src) || '';
      const extractedLabel = getEventWebsiteLabel(src);
      return {
        ...src,
        website_url: src.website_url || extractedWebsite,
        website_label: src.website_label || (extractedLabel !== 'Official Event Website' ? extractedLabel : ''),
        description: getCleanDescription(src.description),
        event_date: new Date(src.event_date).toISOString().slice(0, 16),
        end_date: src.end_date ? new Date(src.end_date).toISOString().slice(0, 16) : ''
      };
    };

    activeEditEventIdRef.current = event.id;
    setEventForm(mapEventToForm(event));
    setPreviewUrl(event.poster_url);
    setEditingEventId(event.id);
    setEventModalOpen(true);

    // Fetch heavy fields (gallery_urls, rich guidelines) on demand instead of upfront for all events
    setIsEventDetailsLoading(true);
    const { data: fullEvent, error } = await supabase.from('events').select('*').eq('id', event.id).single();
    if (activeEditEventIdRef.current !== event.id) return;
    if (error) {
      toast.error('Could not load full event details');
    } else if (fullEvent) {
      setEventForm(mapEventToForm(fullEvent as Event));
    }
    setIsEventDetailsLoading(false);
  }, []);

  const handleEventDelete = useCallback(async (id: string) => {
    if (!window.confirm('Delete this event? Cannot be undone.')) return;
    const { error } = await supabase.from('events').delete().eq('id', id);
    if (!error) {
      setEvents(prev => prev.filter(e => e.id !== id));
      toast.success('Event deleted successfully');
    }
    else toast.error('Error: ' + error.message);
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.[0]) {
      const file = e.target.files[0];
      const validTypes = ['image/jpeg', 'image/png', 'image/webp'];
      if (!validTypes.includes(file.type)) {
        toast.error('Invalid file type. Please upload a JPEG, PNG, or WEBP image.');
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        toast.error('File size exceeds 5MB limit.');
        return;
      }
      setSelectedFile(file);
      setPreviewUrl(URL.createObjectURL(file));
    }
  };

  const [isUploadingGallery, setIsUploadingGallery] = useState(false);

  const uploadImage = async (file: File): Promise<string> => {
    const ext = file.name.split('.').pop();
    const fileName = `${Math.random().toString(36).substring(2)}.${ext}`;
    const { error } = await supabase.storage.from('event_posters').upload(fileName, file);
    if (error) throw error;
    return supabase.storage.from('event_posters').getPublicUrl(fileName).data.publicUrl;
  };

  const handleMultipleGalleryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsUploadingGallery(true);
    const toastId = toast.loading(`Uploading ${files.length} gallery photos...`);
    try {
      const uploadedUrls: string[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        if (file.size > 10 * 1024 * 1024) continue;
        const url = await uploadImage(file);
        uploadedUrls.push(url);
      }

      const existing = eventForm.gallery_urls ? eventForm.gallery_urls.trim() : '';
      const newUrlsStr = uploadedUrls.join(', ');
      const combined = existing ? `${existing}, ${newUrlsStr}` : newUrlsStr;
      
      setEventForm(prev => ({ ...prev, gallery_urls: combined }));
      toast.success(`Successfully uploaded ${uploadedUrls.length} photos!`, { id: toastId });
    } catch (err: any) {
      toast.error('Failed to upload some photos: ' + err.message, { id: toastId });
    } finally {
      setIsUploadingGallery(false);
      e.target.value = '';
    }
  };

  const [isExtractingFolder, setIsExtractingFolder] = useState(false);

  const handleExtractDriveFolder = async () => {
    const currentVal = eventForm.gallery_urls?.trim();
    if (!currentVal) {
      toast.error('Please paste a Google Drive folder link in the field below first.');
      return;
    }

    setIsExtractingFolder(true);
    const toastId = toast.loading('Extracting photo links from Google Drive folder...');
    try {
      const extracted = await fetchDriveFolderImages(currentVal);
      if (extracted.length === 0) {
        toast.error('No photos found in folder. Ensure the folder is set to "Anyone with the link can view".', { id: toastId });
      } else {
        setEventForm(prev => ({
          ...prev,
          gallery_urls: extracted.join(', ')
        }));
        toast.success(`Successfully extracted ${extracted.length} photos from Google Drive folder!`, { id: toastId });
      }
    } catch (err: any) {
      toast.error('Failed to extract: ' + err.message, { id: toastId });
    } finally {
      setIsExtractingFolder(false);
    }
  };

  const handleEventSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsUploading(true);
      let finalPosterUrl = eventForm.poster_url;
      if (selectedFile) finalPosterUrl = await uploadImage(selectedFile);
      const websiteUrlTrimmed = eventForm.website_url?.trim() || null;
      const websiteLabelTrimmed = eventForm.website_label?.trim() || null;
      let finalDescription = eventForm.description ? eventForm.description.trim() : '';

      const payload: any = { 
        ...eventForm, 
        description: finalDescription,
        poster_url: finalPosterUrl,
        end_date: eventForm.end_date ? eventForm.end_date : null,
        website_url: websiteUrlTrimmed,
        website_label: websiteLabelTrimmed
      };
      
      const saveEvent = async (data: any) => {
        if (editingEventId) {
          return await supabase.from('events').update(data).eq('id', editingEventId);
        } else {
          return await supabase.from('events').insert([data]);
        }
      };

      const stripUnknownColumns = (p: any, errMsg: string) => {
        if (errMsg.includes('website_label')) {
          delete p.website_label;
          if (websiteUrlTrimmed) {
            p.description = `${finalDescription}\n\n<!-- website: ${websiteUrlTrimmed}${websiteLabelTrimmed ? ` | ${websiteLabelTrimmed}` : ''} -->`;
          }
        }
        if (errMsg.includes('website_url')) {
          delete p.website_url;
          if (websiteUrlTrimmed) {
            p.description = `${finalDescription}\n\n<!-- website: ${websiteUrlTrimmed}${websiteLabelTrimmed ? ` | ${websiteLabelTrimmed}` : ''} -->`;
          }
        }
        if (errMsg.includes('show_external_website')) {
          delete p.show_external_website;
        }
      };

      let { error } = await saveEvent(payload);

      if (error && (error.message.includes('show_external_website') || error.message.includes('website_url') || error.message.includes('website_label'))) {
        stripUnknownColumns(payload, error.message);
        let retry = await saveEvent(payload);
        if (retry.error && (retry.error.message.includes('show_external_website') || retry.error.message.includes('website_url') || retry.error.message.includes('website_label'))) {
          stripUnknownColumns(payload, retry.error.message);
          const finalRetry = await saveEvent(payload);
          if (finalRetry.error) throw finalRetry.error;
        } else if (retry.error) {
          throw retry.error;
        }
      } else if (error) {
        throw error;
      }

      setEventModalOpen(false); resetEventForm(); fetchEvents();
      toast.success(editingEventId ? 'Event updated!' : 'Event created!');
    } catch (err: any) { toast.error('Error: ' + err.message); }
    finally { setIsUploading(false); }
  };

  const toggleRegistration = useCallback(async (id: string, currentStatus: boolean) => {
    const newStatus = !currentStatus;
    const { error } = await supabase.from('events').update({ is_registration_open: newStatus }).eq('id', id);
    if (!error) {
      setEvents(prev => prev.map(e => e.id === id ? { ...e, is_registration_open: newStatus } : e));
      toast.success(`Registration ${newStatus ? 'opened' : 'closed'}`);
    } else toast.error('Failed to update: ' + error.message);
  }, []);

  const toggleArchive = useCallback(async (id: string, currentStatus: boolean) => {
    const { error } = await supabase.from('events').update({ is_archived: !currentStatus }).eq('id', id);
    if (!error) {
      setEvents(prev => prev.map(e => e.id === id ? { ...e, is_archived: !currentStatus } : e));
      toast.success(`Event ${!currentStatus ? 'archived' : 'unarchived'}`);
    } else toast.error('Failed to update archive status');
  }, []);

  const togglePin = useCallback(async (id: string, currentStatus: boolean) => {
    const { error } = await supabase.from('events').update({ is_pinned: !currentStatus }).eq('id', id);
    if (!error) {
      setEvents(prev => prev.map(e => e.id === id ? { ...e, is_pinned: !currentStatus } : e));
      toast.success(`Event ${!currentStatus ? 'pinned' : 'unpinned'}`);
    } else toast.error('Failed to update pin status');
  }, []);

  const { totalEvents, upcomingCount, completedCount } = useMemo(() => {
    let upcoming = 0;
    let completed = 0;
    for (const e of events) {
      if (e.status === 'upcoming') upcoming += 1;
      else if (e.status === 'completed') completed += 1;
    }
    return { totalEvents: events.length, upcomingCount: upcoming, completedCount: completed };
  }, [events]);

  // ══════════════════════════════════════════════════════════════════════
  //  TEAM STATE & LOGIC
  // ══════════════════════════════════════════════════════════════════════
  const [members, setMembers] = useState<Member[]>([]);
  const [membersLoading, setMembersLoading] = useState(true);
  const [teamSearchTerm, setTeamSearchTerm] = useState('');
  const [teamSortBy, setTeamSortBy] = useState<'name' | 'role' | 'order_index' | 'batch_year'>('order_index');
  const [memberModalOpen, setMemberModalOpen] = useState(false);
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [memberForm, setMemberForm] = useState<Partial<Member>>({
    role_category: 'member', batch_year: '2026-27', is_current: true, order_index: 0,
  });
  const [memberPhotoPreview, setMemberPhotoPreview] = useState<string | null>(null);
  const [isMemberSaving, setIsMemberSaving] = useState(false);

  const deferredTeamSearch = useDeferredValue(teamSearchTerm);

  const filteredAndSortedMembers = React.useMemo(() => {
    let result = members;
    if (deferredTeamSearch) {
      const lowerQuery = deferredTeamSearch.toLowerCase();
      result = result.filter(m => 
        m.name.toLowerCase().includes(lowerQuery) || 
        m.role.toLowerCase().includes(lowerQuery) ||
        (m.batch_year && m.batch_year.toLowerCase().includes(lowerQuery))
      );
    }
    return [...result].sort((a, b) => {
      if (teamSortBy === 'order_index') return a.order_index - b.order_index;
      if (teamSortBy === 'name') return a.name.localeCompare(b.name);
      if (teamSortBy === 'role') {
        const getRoleWeight = (cat: string) => {
          const idx = ROLE_CATEGORIES.findIndex(c => c.value === cat);
          return idx === -1 ? 999 : idx;
        };
        const weightDiff = getRoleWeight(a.role_category) - getRoleWeight(b.role_category);
        if (weightDiff !== 0) return weightDiff;
        return a.name.localeCompare(b.name);
      }
      if (teamSortBy === 'batch_year') return (b.batch_year || '').localeCompare(a.batch_year || '');
      return 0;
    });
  }, [members, deferredTeamSearch, teamSortBy]);

  const fetchMembers = async () => {
    setMembersLoading(true);
    const { data, error } = await supabase.from('team_members').select('*').order('order_index', { ascending: true }).limit(500);
    if (!error && data) setMembers(data);
    setMembersLoading(false);
  };

  const resetMemberForm = () => {
    setMemberForm({ role_category: 'member', batch_year: '2026-27', is_current: true, order_index: 0 });
    setMemberPhotoPreview(null); setEditingMemberId(null);
  };

  const handleMemberEdit = (m: Member) => {
    setMemberForm({ ...m });
    setMemberPhotoPreview(toDirectImageUrl(m.photo_url));
    setEditingMemberId(m.id); setMemberModalOpen(true);
  };

  const handleMemberDelete = async (id: string) => {
    if (!window.confirm('Delete this team member? Cannot be undone.')) return;
    const { error } = await supabase.from('team_members').delete().eq('id', id);
    if (!error) {
      setMembers(prev => prev.filter(m => m.id !== id));
      toast.success('Team member deleted');
    }
    else toast.error('Error: ' + error.message);
  };

  const handleMemberSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsMemberSaving(true);
      const payload = { ...memberForm };
      
      // Auto-fill Role Title if left blank
      if (!payload.role || payload.role.trim() === '') {
        const cat = ROLE_CATEGORIES.find(c => c.value === (payload.role_category || 'member'));
        payload.role = cat ? cat.label : 'Member';
      }

      if (editingMemberId) {
        let { error } = await supabase.from('team_members').update(payload).eq('id', editingMemberId);
        if (error && (error.message.includes('instagram_url') || error.message.includes('email'))) {
          delete (payload as any).instagram_url;
          delete (payload as any).email;
          const retry = await supabase.from('team_members').update(payload).eq('id', editingMemberId);
          if (retry.error) throw retry.error;
        } else if (error) throw error;
      } else {
        let { error } = await supabase.from('team_members').insert([payload]);
        if (error && (error.message.includes('instagram_url') || error.message.includes('email'))) {
          delete (payload as any).instagram_url;
          delete (payload as any).email;
          const retry = await supabase.from('team_members').insert([payload]);
          if (retry.error) throw retry.error;
        } else if (error) throw error;
      }
      setMemberModalOpen(false); resetMemberForm(); fetchMembers();
      toast.success(editingMemberId ? 'Member updated!' : 'Member added!');
    } catch (err: any) { 
      console.error("Submission error:", err);
      toast.error('Error saving member: ' + (err.message || JSON.stringify(err))); 
    } finally {
      setIsMemberSaving(false);
    }
  };

  const currentMembers = members.filter(m => m.is_current).length;
  const pastMembers = members.filter(m => !m.is_current).length;

  // ══════════════════════════════════════════════════════════════════════
  //  HALL OF FAME STATE & LOGIC
  // ══════════════════════════════════════════════════════════════════════
  const [hofEntries, setHofEntries] = useState<HallOfFameEntry[]>([]);
  const [hofLoading, setHofLoading] = useState(true);
  const [hofModalOpen, setHofModalOpen] = useState(false);
  const [editingHofId, setEditingHofId] = useState<string | null>(null);
  const [hofForm, setHofForm] = useState<Partial<HallOfFameEntry>>({
    category: 'achievement', order_index: 0
  });
  const [hofPhotoPreview, setHofPhotoPreview] = useState<string | null>(null);
  const [isHofSaving, setIsHofSaving] = useState(false);

  const fetchHofEntries = async () => {
    setHofLoading(true);
    const { data, error } = await supabase.from('hall_of_fame').select('*').order('created_at', { ascending: false }).limit(500);
    if (!error && data) setHofEntries(data);
    setHofLoading(false);
  };

  const resetHofForm = () => {
    setHofForm({ category: 'achievement', order_index: 0 });
    setHofPhotoPreview(null); setEditingHofId(null);
  };

  const handleHofEdit = (entry: HallOfFameEntry) => {
    setHofForm({ ...entry });
    setHofPhotoPreview(toDirectImageUrl(entry.photo_url));
    setEditingHofId(entry.id); setHofModalOpen(true);
  };

  const handleHofDelete = async (id: string) => {
    if (!window.confirm('Delete this entry? Cannot be undone.')) return;
    const { error } = await supabase.from('hall_of_fame').delete().eq('id', id);
    if (!error) {
      setHofEntries(prev => prev.filter(e => e.id !== id));
      toast.success('Hall of Fame entry deleted');
    }
    else toast.error('Error: ' + error.message);
  };

  const handleHofSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsHofSaving(true);
      const payload = { ...hofForm };

      if (editingHofId) {
        const { error } = await supabase.from('hall_of_fame').update(payload).eq('id', editingHofId);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('hall_of_fame').insert([payload]);
        if (error) throw error;
      }
      setHofModalOpen(false); resetHofForm(); fetchHofEntries();
      toast.success(editingHofId ? 'Entry updated!' : 'Entry added!');
    } catch (err: any) { 
      console.error("Submission error:", err);
      toast.error('Error saving entry: ' + (err.message || JSON.stringify(err))); 
    } finally {
      setIsHofSaving(false);
    }
  };

  // ══════════════════════════════════════════════════════════════════════
  //  LEGACY MEMBERS STATE & LOGIC
  // ══════════════════════════════════════════════════════════════════════
  const [legacyMembers, setLegacyMembers] = useState<LegacyMember[]>([]);
  const [legacyLoading, setLegacyLoading] = useState(true);
  const [legacySearchTerm, setLegacySearchTerm] = useState('');
  const [legacyRoleFilter, setLegacyRoleFilter] = useState<'all' | 'President' | 'Vice President'>('all');
  const [legacyModalOpen, setLegacyModalOpen] = useState(false);
  const [isLegacySaving, setIsLegacySaving] = useState(false);
  const [editingLegacyId, setEditingLegacyId] = useState<string | null>(null);
  const [legacyForm, setLegacyForm] = useState<Partial<LegacyMember>>({
    role: 'President',
    tenure: '2023 - 2024',
    company: '',
    company_role: '',
    location: 'Bengaluru, India',
    order_index: 0
  });
  const [legacyPhotoPreview, setLegacyPhotoPreview] = useState<string | null>(null);

  const fetchLegacyMembers = async () => {
    try {
      setLegacyLoading(true);
      const { data, error } = await supabase
        .from('legacy_members')
        .select('*')
        .order('order_index', { ascending: true })
        .limit(500);
      if (!error && data) setLegacyMembers(data);
    } catch (err) {
      console.error('Error fetching legacy members:', err);
    } finally {
      setLegacyLoading(false);
    }
  };

  const resetLegacyForm = () => {
    setLegacyForm({
      name: '',
      role: 'President',
      tenure: '2023 - 2024',
      company: '',
      company_role: '',
      location: 'Bengaluru, India',
      photo_url: '',
      linkedin_url: '',
      quote: '',
      bio: '',
      key_contributions: '',
      order_index: 0
    });
    setLegacyPhotoPreview(null);
    setEditingLegacyId(null);
  };

  const handleLegacyEdit = (member: LegacyMember) => {
    setLegacyForm({ ...member });
    setLegacyPhotoPreview(toDirectImageUrl(member.photo_url || null));
    setEditingLegacyId(member.id);
    setLegacyModalOpen(true);
  };

  const handleLegacyDelete = async (id: string) => {
    if (!window.confirm('Delete this Legacy member? Cannot be undone.')) return;
    const { error } = await supabase.from('legacy_members').delete().eq('id', id);
    if (!error) {
      setLegacyMembers(prev => prev.filter(m => m.id !== id));
      toast.success('Legacy member deleted');
    } else {
      toast.error('Error deleting member: ' + error.message);
    }
  };

  const handleLegacySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsLegacySaving(true);

      // Rule Validation Check:
      // President: 1 per year/tenure
      // Vice President: max 2 per year/tenure
      const sameTenureMembers = legacyMembers.filter(
        m => m.tenure.trim().toLowerCase() === (legacyForm.tenure || '').trim().toLowerCase() && m.id !== editingLegacyId
      );

      if (legacyForm.role === 'President') {
        const existingPresident = sameTenureMembers.find(m => m.role === 'President');
        if (existingPresident) {
          toast(`Note: ${existingPresident.name} is already listed as President for ${legacyForm.tenure}.`, { icon: 'ℹ️' });
        }
      } else if (legacyForm.role === 'Vice President') {
        const existingVPs = sameTenureMembers.filter(m => m.role === 'Vice President');
        if (existingVPs.length >= 2) {
          toast(`Note: There are already ${existingVPs.length} Vice Presidents listed for ${legacyForm.tenure}.`, { icon: 'ℹ️' });
        }
      }

      const payload = {
        name: legacyForm.name,
        role: legacyForm.role,
        tenure: legacyForm.tenure,
        company: legacyForm.company,
        company_role: legacyForm.company_role,
        location: legacyForm.location,
        photo_url: legacyForm.photo_url || null,
        linkedin_url: legacyForm.linkedin_url || null,
        quote: legacyForm.quote || null,
        bio: legacyForm.bio,
        key_contributions: legacyForm.key_contributions || '',
        order_index: legacyForm.order_index ?? 0
      };

      if (editingLegacyId) {
        const { error } = await supabase.from('legacy_members').update(payload).eq('id', editingLegacyId);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('legacy_members').insert([payload]);
        if (error) throw error;
      }

      setLegacyModalOpen(false);
      resetLegacyForm();
      fetchLegacyMembers();
      toast.success(editingLegacyId ? 'Legacy member updated!' : 'Legacy member added!');
    } catch (err: any) {
      console.error('Submission error:', err);
      toast.error('Error saving entry: ' + (err.message || JSON.stringify(err)));
    } finally {
      setIsLegacySaving(false);
    }
  };

  const deferredLegacySearch = useDeferredValue(legacySearchTerm);

  const filteredLegacyMembers = React.useMemo(() => {
    let result = legacyMembers;
    if (deferredLegacySearch) {
      const q = deferredLegacySearch.toLowerCase();
      result = result.filter(m =>
        m.name.toLowerCase().includes(q) ||
        m.company.toLowerCase().includes(q) ||
        m.company_role.toLowerCase().includes(q) ||
        m.tenure.toLowerCase().includes(q)
      );
    }
    if (legacyRoleFilter !== 'all') {
      result = result.filter(m => m.role === legacyRoleFilter);
    }
    return result;
  }, [legacyMembers, deferredLegacySearch, legacyRoleFilter]);

  // ══════════════════════════════════════════════════════════════════════
  //  SPONSORS STATE & LOGIC
  // ══════════════════════════════════════════════════════════════════════
  const [sponsors, setSponsors] = useState<Sponsor[]>([]);
  const [sponsorsLoading, setSponsorsLoading] = useState(true);
  const [sponsorsSearchTerm, setSponsorsSearchTerm] = useState('');
  const [sponsorModalOpen, setSponsorModalOpen] = useState(false);
  const [editingSponsorId, setEditingSponsorId] = useState<string | null>(null);
  const [sponsorForm, setSponsorForm] = useState<Partial<Sponsor>>({ order_index: 0 });
  const [sponsorFile, setSponsorFile] = useState<File | null>(null);
  const [sponsorLogoPreview, setSponsorLogoPreview] = useState<string | null>(null);
  const [isSponsorSaving, setIsSponsorSaving] = useState(false);

  const fetchSponsors = async () => {
    setSponsorsLoading(true);
    const { data, error } = await supabase.from('sponsors').select('*').order('order_index', { ascending: true });
    if (!error && data) setSponsors(data);
    setSponsorsLoading(false);
  };

  const resetSponsorForm = () => {
    setSponsorForm({ name: '', logo_url: '', website_url: '', order_index: sponsors.length });
    setSponsorFile(null);
    setSponsorLogoPreview(null);
    setEditingSponsorId(null);
  };

  const handleSponsorEdit = (sponsor: Sponsor) => {
    setSponsorForm({ ...sponsor });
    setSponsorLogoPreview(toDirectImageUrl(sponsor.logo_url) || sponsor.logo_url);
    setEditingSponsorId(sponsor.id);
    setSponsorModalOpen(true);
  };

  const handleSponsorDelete = async (id: string) => {
    if (!window.confirm(`Delete "${id}" sponsor? Cannot be undone.`)) return;
    const { error } = await supabase.from('sponsors').delete().eq('id', id);
    if (!error) {
      setSponsors(prev => prev.filter(s => s.id !== id));
      toast.success('Sponsor deleted successfully');
    } else {
      toast.error('Error: ' + error.message);
    }
  };

  const uploadSponsorLogo = async (file: File): Promise<string> => {
    const ext = file.name.split('.').pop();
    const fileName = `sponsor_${Math.random().toString(36).substring(2)}_${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from('sponsors').upload(fileName, file);
    if (error) throw error;
    return supabase.storage.from('sponsors').getPublicUrl(fileName).data.publicUrl;
  };

  const handleSponsorFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.[0]) {
      const file = e.target.files[0];
      const validTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml'];
      if (!validTypes.includes(file.type)) {
        toast.error('Please upload a valid image (PNG, JPEG, WEBP, SVG).');
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        toast.error('File size exceeds 5MB limit.');
        return;
      }
      setSelectedFile(null);
      setSponsorFile(file);
      setSponsorLogoPreview(URL.createObjectURL(file));
    }
  };

  const handleSponsorSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsSponsorSaving(true);
      let finalLogoUrl = sponsorForm.logo_url?.trim() || '';
      if (sponsorFile) {
        finalLogoUrl = await uploadSponsorLogo(sponsorFile);
      }
      if (!finalLogoUrl) {
        toast.error('Please upload a logo image or provide a logo URL.');
        return;
      }

      const payload = {
        name: sponsorForm.name?.trim() || 'Sponsor',
        logo_url: finalLogoUrl,
        website_url: sponsorForm.website_url?.trim() || null,
        order_index: Number(sponsorForm.order_index) || 0
      };

      if (editingSponsorId) {
        const { error } = await supabase.from('sponsors').update(payload).eq('id', editingSponsorId);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('sponsors').insert([payload]);
        if (error) throw error;
      }

      setSponsorModalOpen(false);
      resetSponsorForm();
      fetchSponsors();
      toast.success(editingSponsorId ? 'Sponsor updated!' : 'Sponsor added!');
    } catch (err: any) {
      toast.error('Error: ' + (err.message || 'Failed to save sponsor'));
    } finally {
      setIsSponsorSaving(false);
    }
  };

  const deferredSponsorsSearch = useDeferredValue(sponsorsSearchTerm);

  const filteredSponsors = React.useMemo(() => {
    if (!deferredSponsorsSearch) return sponsors;
    const q = deferredSponsorsSearch.toLowerCase();
    return sponsors.filter(s => s.name.toLowerCase().includes(q) || (s.website_url && s.website_url.toLowerCase().includes(q)));
  }, [sponsors, deferredSponsorsSearch]);

  // ══════════════════════════════════════════════════════════════════════
  //  CORE TEAM APPLICATIONS STATE & LOGIC
  // ══════════════════════════════════════════════════════════════════════
  const [applications, setApplications] = useState<CoreTeamApplication[]>([]);
  const [applicationsLoading, setApplicationsLoading] = useState(true);
  const [applicationsSearchTerm, setApplicationsSearchTerm] = useState('');
  const [applicationsTeamFilter, setApplicationsTeamFilter] = useState('all');
  const [applicationsStatusFilter, setApplicationsStatusFilter] = useState('all');
  const [signedResumeUrls, setSignedResumeUrls] = useState<Record<string, string>>({});
  const [isHiringOpen, setIsHiringOpen] = useState<boolean>(true);
  const [hiringLoading, setHiringLoading] = useState<boolean>(true);
  const [isUpdatingHiring, setIsUpdatingHiring] = useState<boolean>(false);
  const [emailModalApp, setEmailModalApp] = useState<CoreTeamApplication | null>(null);
  const [emailSubject, setEmailSubject] = useState('');
  const [emailMessage, setEmailMessage] = useState('');
  const [isSendingEmail, setIsSendingEmail] = useState(false);

  const extractResumeStoragePath = (resumeValue?: string | null): string | null => {
    if (!resumeValue) return null;
    if (resumeValue.startsWith('resumes/')) {
      return resumeValue.slice('resumes/'.length);
    }
    const match = resumeValue.match(/\/storage\/v1\/object\/(?:public|sign|authenticated)\/resumes\/([^?#]+)/);
    return match ? decodeURIComponent(match[1]) : null;
  };

  const getSafeHttpUrl = (url?: string | null): string | null => {
    if (!url) return null;
    try {
      const parsed = new URL(url.trim());
      return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.toString() : null;
    } catch {
      return null;
    }
  };

  const resolveResumeUrl = (resumeValue?: string | null): string | null => {
    if (!resumeValue) return null;
    const storagePath = extractResumeStoragePath(resumeValue);
    if (storagePath) {
      return signedResumeUrls[storagePath] || getSafeHttpUrl(resumeValue);
    }
    return getSafeHttpUrl(resumeValue);
  };

  const fetchHiringStatus = async () => {
    setHiringLoading(true);
    const { data, error } = await supabase
      .from('site_settings')
      .select('value')
      .eq('key', 'core_team_hiring_open')
      .maybeSingle();

    if (!error && data && typeof data.value === 'boolean') {
      setIsHiringOpen(data.value);
    }
    setHiringLoading(false);
  };

  const handleToggleHiring = async () => {
    const nextValue = !isHiringOpen;
    setIsUpdatingHiring(true);
    const { error } = await supabase
      .from('site_settings')
      .upsert(
        {
          key: 'core_team_hiring_open',
          value: nextValue,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'key' }
      );

    setIsUpdatingHiring(false);

    if (error) {
      toast.error('Failed to update hiring status: ' + error.message);
      return;
    }

    setIsHiringOpen(nextValue);
    toast.success(nextValue ? 'Core Team hiring is now OPEN' : 'Core Team hiring is now CLOSED');
  };

  const fetchApplications = async () => {
    setApplicationsLoading(true);
    let { data, error } = await supabase
      .from('core_team_applications')
      .select('*')
      .order('created_at', { ascending: false });

    // Fallback in case the existing table doesn't have a created_at column
    if (error) {
      const retry = await supabase.from('core_team_applications').select('*');
      data = retry.data;
      error = retry.error;
    }

    if (!error && data) {
      setApplications(data);
      const storagePaths = Array.from(
        new Set(data.map((app: CoreTeamApplication) => extractResumeStoragePath(app.resume)).filter((p: string | null): p is string => Boolean(p)))
      );
      if (storagePaths.length > 0) {
        const { data: signedData } = await supabase.storage
          .from('resumes')
          .createSignedUrls(storagePaths, 7200);
        if (signedData) {
          const urlMap: Record<string, string> = {};
          signedData.forEach((item) => {
            if (item.path && item.signedUrl) {
              urlMap[item.path] = item.signedUrl;
            }
          });
          setSignedResumeUrls(urlMap);
        }
      } else {
        setSignedResumeUrls({});
      }
    }
    setApplicationsLoaded(true);
    setApplicationsLoading(false);
  };

  // Lazy-load data only when each tab is first opened
  useEffect(() => {
    if (loadedTabsRef.current.has(activeTab)) return;
    loadedTabsRef.current.add(activeTab);

    if (activeTab === 'events') fetchEvents();
    else if (activeTab === 'team') fetchMembers();
    else if (activeTab === 'hall_of_fame') fetchHofEntries();
    else if (activeTab === 'legacy') fetchLegacyMembers();
    else if (activeTab === 'sponsors') fetchSponsors();
    else if (activeTab === 'applications') {
      fetchApplications();
      fetchHiringStatus();
    }
  }, [activeTab]);

  const handleApplicationStatusChange = async (id: string, status: string) => {
    const { error } = await supabase
      .from('core_team_applications')
      .update({ status })
      .eq('id', id);

    if (error) {
      toast.error('Failed to update status: ' + error.message);
      return;
    }
    setApplications(prev => prev.map(app => (app.id === id ? { ...app, status } : app)));
    toast.success(`Application marked as ${status}`);
  };

  const cleanupUploadedResumes = async (resumeUrls: Array<string | null | undefined>) => {
    const paths = resumeUrls.map(extractResumeStoragePath).filter((p): p is string => Boolean(p));
    if (paths.length === 0) return;
    await supabase.storage.from('resumes').remove(paths);
  };

  const handleApplicationDelete = async (id: string, uid: string) => {
    if (!window.confirm(`Delete application from "${uid}"? Cannot be undone.`)) return;
    const targetApp = applications.find(app => app.id === id);
    const { error } = await supabase.from('core_team_applications').delete().eq('id', id);
    if (!error) {
      await cleanupUploadedResumes([targetApp?.resume]);
      setApplications(prev => prev.filter(app => app.id !== id));
      toast.success('Application deleted');
    } else {
      toast.error('Error: ' + error.message);
    }
  };

  const handleBulkDeleteApplications = async () => {
    if (filteredApplications.length === 0) {
      toast.error('No applications to delete');
      return;
    }
    const isFiltered = applicationsSearchTerm.trim() !== '' || applicationsTeamFilter !== 'all' || applicationsStatusFilter !== 'all';
    const promptMsg = isFiltered
      ? `Delete the ${filteredApplications.length} filtered application(s)? Cannot be undone.`
      : `Delete ALL ${filteredApplications.length} core team application(s)? Cannot be undone.`;
    if (!window.confirm(promptMsg)) return;

    const idsToDelete = filteredApplications.map(app => app.id);
    const resumeUrls = filteredApplications.map(app => app.resume);
    const chunkSize = 100;
    for (let i = 0; i < idsToDelete.length; i += chunkSize) {
      const chunk = idsToDelete.slice(i, i + chunkSize);
      const { error } = await supabase
        .from('core_team_applications')
        .delete()
        .in('id', chunk);
      if (error) {
        toast.error('Error: ' + error.message);
        return;
      }
    }

    await cleanupUploadedResumes(resumeUrls);
    const deletedSet = new Set(idsToDelete);
    setApplications(prev => prev.filter(app => !deletedSet.has(app.id)));
    toast.success(`Deleted ${idsToDelete.length} application(s)`);
  };

  const applyEmailTemplate = (
    template: 'interview' | 'shortlisted' | 'accepted' | 'custom',
    app: CoreTeamApplication
  ) => {
    const teamText = app.team?.trim() || 'Core Team';
    if (template === 'interview') {
      setEmailSubject(`Interview Invite — ADC CU (${teamText})`);
      setEmailMessage(
        `Congratulations! We loved reviewing your application for ${teamText} and would like to invite you for a short interview.\n\nInterview Details:\n- Date: [Enter Date]\n- Time: [Enter Time]\n- Mode / Venue: [Enter Venue or Meet Link]\n\nPlease reply to this email to confirm your availability.`
      );
    } else if (template === 'shortlisted') {
      setEmailSubject(`You're Shortlisted — ADC CU Core Team`);
      setEmailMessage(
        `Great news! Your application for ${teamText} has been shortlisted by the ADC Chandigarh University core leads.\n\nWe will reach out shortly via phone or WhatsApp with your interview slot. Stay tuned!`
      );
    } else if (template === 'accepted') {
      setEmailSubject(`Welcome to ADC CU Core Team!`);
      setEmailMessage(
        `We are thrilled to welcome you to the Alexa Developers Community, Chandigarh University Core Team (${teamText})!\n\nOur leads will share onboarding steps and next meeting details with you soon.`
      );
    } else {
      setEmailSubject(`Update on your ADC CU Core Team Application`);
      setEmailMessage('');
    }
  };

  const openPersonalEmailModal = (app: CoreTeamApplication) => {
    setEmailModalApp(app);
    applyEmailTemplate('custom', app);
  };

  const closePersonalEmailModal = () => {
    if (isSendingEmail) return;
    setEmailModalApp(null);
    setEmailSubject('');
    setEmailMessage('');
  };

  const handleSendPersonalEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailModalApp) return;

    const trimmedSubject = emailSubject.trim();
    const trimmedMessage = emailMessage.trim();
    if (!trimmedSubject) {
      toast.error('Please enter an email subject');
      return;
    }
    if (!trimmedMessage) {
      toast.error('Please enter a personal message');
      return;
    }

    setIsSendingEmail(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        toast.error('Admin session expired. Please log in again.');
        return;
      }

      const response = await fetch('/api/send-application-email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          to: emailModalApp.email,
          recipientName: emailModalApp.name || '',
          subject: trimmedSubject,
          message: trimmedMessage,
        }),
      });

      const contentType = response.headers.get('content-type') || '';
      const result = contentType.includes('application/json') ? await response.json() : null;

      if (!response.ok) {
        toast.error(result?.error || `Failed to send email (HTTP ${response.status})`);
        return;
      }

      toast.success(`Email sent to ${emailModalApp.email}`);
      setEmailModalApp(null);
      setEmailSubject('');
      setEmailMessage('');
    } catch (error) {
      console.error('Personal email error:', error);
      toast.error('Network error while sending email');
    } finally {
      setIsSendingEmail(false);
    }
  };

  const applicationTeams = React.useMemo(() => {
    const teams = new Set<string>();
    applications.forEach((a) => {
      if (!a.team) return;
      a.team
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
        .forEach((t) => teams.add(t));
    });
    return Array.from(teams);
  }, [applications]);

  const deferredApplicationsSearch = useDeferredValue(applicationsSearchTerm);

  const filteredApplications = React.useMemo(() => {
    return applications.filter(app => {
      const appTeams = (app.team || '')
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      const matchesTeam = applicationsTeamFilter === 'all' || appTeams.includes(applicationsTeamFilter);
      const currentStatus = (app.status || 'pending').toLowerCase();
      const matchesStatus = applicationsStatusFilter === 'all' || currentStatus === applicationsStatusFilter;
      const q = deferredApplicationsSearch.trim().toLowerCase();
      const matchesSearch = !q ||
        app.name?.toLowerCase().includes(q) ||
        app.uid?.toLowerCase().includes(q) ||
        app.phone?.toLowerCase().includes(q) ||
        app.email?.toLowerCase().includes(q) ||
        app.degree?.toLowerCase().includes(q) ||
        app.team?.toLowerCase().includes(q) ||
        app.reason?.toLowerCase().includes(q);
      return matchesTeam && matchesStatus && matchesSearch;
    });
  }, [applications, applicationsTeamFilter, applicationsStatusFilter, deferredApplicationsSearch]);

  const handleExportApplicationsCsv = () => {
    if (filteredApplications.length === 0) {
      toast.error('No applications to export');
      return;
    }
    const escapeCsv = (val: string | null | undefined) => {
      let str = String(val ?? '');
      // Mitigate CSV formula injection in spreadsheet tools
      if (/^[=+\-@\t\r]/.test(str)) {
        str = `'${str}`;
      }
      return `"${str.replace(/"/g, '""')}"`;
    };
    const headers = ['Name', 'UID', 'Phone', 'Email', 'Year', 'Degree', 'Team', 'Status', 'Resume', 'Reason', 'Submitted At'];
    const rows = filteredApplications.map(app => [
      escapeCsv(app.name || ''),
      escapeCsv(app.uid),
      escapeCsv(app.phone || ''),
      escapeCsv(app.email),
      escapeCsv(app.year),
      escapeCsv(app.degree),
      escapeCsv(app.team),
      escapeCsv(app.status || 'pending'),
      escapeCsv(resolveResumeUrl(app.resume) || app.resume),
      escapeCsv(app.reason),
      escapeCsv(app.created_at || ''),
    ].join(','));
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `core-team-applications-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  // ══════════════════════════════════════════════════════════════════════
  //  RENDER
  // ══════════════════════════════════════════════════════════════════════
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans selection:bg-[#0ea5e9]/20 pt-16">
      <Toaster position="top-right" toastOptions={{ className: 'font-semibold text-sm rounded-xl border border-slate-200 shadow-sm' }} />

      {/* Header Bar */}
      <div className="bg-white border-b border-slate-200 px-6 md:px-12 py-4 flex items-center justify-between sticky top-16 z-20 transform-gpu">
        <h1 className="text-2xl font-display font-black text-slate-800 flex items-center gap-3">
          <LayoutDashboard size={26} className="text-[#0ea5e9]" /> Admin Hub
        </h1>
        <button onClick={handleLogout}
          className="px-4 py-2 rounded-xl border border-slate-200 text-slate-500 hover:text-red-600 hover:border-red-200 hover:bg-red-50 transition-colors flex items-center gap-2 text-sm font-semibold">
          <LogOut size={15} /> Logout
        </button>
      </div>

      {/* Tab Bar */}
      <div className="bg-white border-b border-slate-200 px-6 md:px-12 flex gap-0 overflow-x-auto">
        {[
          { key: 'events', label: 'Events', icon: Calendar },
          { key: 'team', label: 'Team', icon: Users },
          { key: 'legacy', label: 'Legacy', icon: History },
          { key: 'hall_of_fame', label: 'Hall of Fame', icon: Activity },
          { key: 'sponsors', label: 'Sponsors', icon: Award },
          { key: 'applications', label: applicationsLoaded ? `Applications (${applications.length})` : 'Applications', icon: ClipboardList },
        ].map(({ key, label, icon: Icon }) => (
          <button key={key}
            onClick={() => setActiveTab(key as any)}
            className={`flex items-center gap-2 px-6 py-4 text-sm font-bold border-b-2 transition-colors shrink-0 ${
              activeTab === key
                ? 'border-[#0ea5e9] text-[#0ea5e9]'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}>
            <Icon size={16} /> {label}
          </button>
        ))}
      </div>

      <div className="max-w-7xl mx-auto p-6 md:p-10">

        {/* ── EVENTS TAB ─────────────────────────────────────── */}
        {activeTab === 'events' && (
          <>
            {/* Stats */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
              {[
                { label: 'Total Events', value: totalEvents, icon: Activity, color: 'text-blue-600 bg-blue-50' },
                { label: 'Upcoming', value: upcomingCount, icon: Calendar, color: 'text-emerald-600 bg-emerald-50' },
                { label: 'Completed', value: completedCount, icon: Clock, color: 'text-slate-600 bg-slate-100' },
              ].map(({ label, value, icon: Icon, color }) => (
                <div key={label} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex items-center gap-5">
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${color}`}>
                    <Icon size={24} />
                  </div>
                  <div>
                    <p className="text-slate-500 text-xs font-mono uppercase tracking-widest">{label}</p>
                    <p className="text-3xl font-display font-black text-slate-800">{value}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row justify-between items-center mb-6 gap-4">
              <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
                <input 
                  type="text" 
                  placeholder="Search events..." 
                  value={eventsSearchTerm}
                  onChange={(e) => { setEventsSearchTerm(e.target.value); setVisibleEventsCount(12); }}
                  className="bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-800 focus:border-[#0ea5e9] focus:ring-2 focus:ring-[#0ea5e9]/20 outline-none w-full sm:w-64"
                />
                <select
                  value={eventsStatusFilter}
                  onChange={(e) => { setEventsStatusFilter(e.target.value as 'all' | 'upcoming' | 'completed' | 'archived'); setVisibleEventsCount(12); }}
                  className="bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-800 focus:border-[#0ea5e9] focus:ring-2 focus:ring-[#0ea5e9]/20 outline-none w-full sm:w-auto cursor-pointer"
                >
                  <option value="all">All Events</option>
                  <option value="upcoming">Upcoming</option>
                  <option value="completed">Completed</option>
                  <option value="archived">Archived</option>
                </select>
                <select
                  value={eventsSortBy}
                  onChange={(e) => { setEventsSortBy(e.target.value as 'date_desc' | 'date_asc' | 'name'); setVisibleEventsCount(12); }}
                  className="bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-800 focus:border-[#0ea5e9] focus:ring-2 focus:ring-[#0ea5e9]/20 outline-none w-full sm:w-auto cursor-pointer"
                >
                  <option value="date_desc">Newest First</option>
                  <option value="date_asc">Oldest First</option>
                  <option value="name">Name A-Z</option>
                </select>
              </div>
              <button onClick={() => { resetEventForm(); setEventModalOpen(true); }}
                className="bg-[#0ea5e9] text-white px-5 py-2.5 rounded-xl font-bold hover:bg-[#0284c7] transition-all flex items-center gap-2 shadow-sm w-full sm:w-auto justify-center">
                <Plus size={18} /> Create Event
              </button>
            </div>

            {/* Events Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {eventsLoading ? (
                <div className="col-span-full flex justify-center py-24">
                  <div className="w-10 h-10 border-[3px] border-slate-200 border-t-[#0ea5e9] rounded-full animate-spin" />
                </div>
              ) : filteredAndSortedEvents.length === 0 ? (
                <div className="col-span-full text-center py-20 bg-white rounded-2xl border border-slate-200">
                  <Calendar size={36} className="text-slate-300 mx-auto mb-3" />
                  <p className="text-slate-500 font-semibold">No events found.</p>
                </div>
              ) : visibleEvents.map(event => (
                <EventAdminCard
                  key={event.id}
                  event={event}
                  onToggleRegistration={toggleRegistration}
                  onTogglePin={togglePin}
                  onToggleArchive={toggleArchive}
                  onEdit={handleEventEdit}
                  onDelete={handleEventDelete}
                />
              ))}
            </div>
            {!eventsLoading && visibleEventsCount < filteredAndSortedEvents.length && (
              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setVisibleEventsCount(prev => prev + 12)}
                  className="px-5 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 font-semibold text-sm hover:border-[#0ea5e9] hover:text-[#0ea5e9] transition-colors shadow-sm"
                >
                  Load More ({filteredAndSortedEvents.length - visibleEventsCount} remaining)
                </button>
                <button
                  type="button"
                  onClick={() => setVisibleEventsCount(filteredAndSortedEvents.length)}
                  className="px-4 py-2.5 rounded-xl text-slate-500 hover:text-slate-800 font-semibold text-sm transition-colors"
                >
                  Show All ({filteredAndSortedEvents.length})
                </button>
              </div>
            )}
          </>
        )}

        {/* ── TEAM TAB ───────────────────────────────────────── */}
        {activeTab === 'team' && (
          <>
            {/* Stats */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
              {[
                { label: 'Total Members', value: members.length, icon: Users, color: 'text-blue-600 bg-blue-50' },
                { label: 'Current Team', value: currentMembers, icon: CheckCircle2, color: 'text-emerald-600 bg-emerald-50' },
                { label: 'Past Members', value: pastMembers, icon: Clock, color: 'text-slate-600 bg-slate-100' },
              ].map(({ label, value, icon: Icon, color }) => (
                <div key={label} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex items-center gap-5">
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${color}`}>
                    <Icon size={24} />
                  </div>
                  <div>
                    <p className="text-slate-500 text-xs font-mono uppercase tracking-widest">{label}</p>
                    <p className="text-3xl font-display font-black text-slate-800">{value}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row justify-between items-center mb-6 gap-4">
              <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
                <input 
                  type="text" 
                  placeholder="Search members..." 
                  value={teamSearchTerm}
                  onChange={(e) => setTeamSearchTerm(e.target.value)}
                  className="bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-800 focus:border-[#0ea5e9] focus:ring-2 focus:ring-[#0ea5e9]/20 outline-none w-full sm:w-64"
                />
                <select
                  value={teamSortBy}
                  onChange={(e) => setTeamSortBy(e.target.value as any)}
                  className="bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-800 focus:border-[#0ea5e9] focus:ring-2 focus:ring-[#0ea5e9]/20 outline-none w-full sm:w-auto cursor-pointer"
                >
                  <option value="order_index">Sort by Order</option>
                  <option value="name">Sort by Name</option>
                  <option value="role">Sort by Role</option>
                  <option value="batch_year">Sort by Batch</option>
                </select>
              </div>
              <button onClick={() => { resetMemberForm(); setMemberModalOpen(true); }}
                className="bg-[#0ea5e9] text-white px-5 py-2.5 rounded-xl font-bold hover:bg-[#0284c7] transition-all flex items-center justify-center gap-2 shadow-sm w-full sm:w-auto">
                <Plus size={18} /> Add Member
              </button>
            </div>

            {/* Members List */}
            <div className="space-y-3">
              {membersLoading ? (
                <div className="flex justify-center py-24">
                  <div className="w-10 h-10 border-[3px] border-slate-200 border-t-[#0ea5e9] rounded-full animate-spin" />
                </div>
              ) : filteredAndSortedMembers.length === 0 ? (
                <div className="text-center py-20 bg-white rounded-2xl border border-slate-200">
                  <Users size={36} className="text-slate-300 mx-auto mb-3" />
                  <p className="text-slate-500 font-semibold">No members found.</p>
                </div>
              ) : filteredAndSortedMembers.map(m => (
                <div key={m.id} className="content-auto bg-white border border-slate-200 rounded-xl p-4 flex items-center gap-4 hover:shadow-sm transition-shadow">
                  <MemberAvatar url={m.photo_url} name={m.name} />
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-0.5">
                      <h3 className="font-bold text-slate-800 text-sm">{m.name}</h3>
                      <span className={`text-[9px] font-bold uppercase tracking-widest px-1.5 py-0.5 rounded ${m.is_current ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                        {m.is_current ? 'Current' : `Past · ${m.batch_year}`}
                      </span>
                    </div>
                    <p className="text-[#0ea5e9] text-xs font-bold uppercase tracking-widest">{m.role}</p>
                    <p className="text-slate-400 text-xs">{ROLE_CATEGORIES.find(c => c.value === m.role_category)?.label} · Order #{m.order_index}</p>
                  </div>
                  {m.linkedin_url && (
                    <a href={m.linkedin_url} target="_blank" rel="noreferrer" className="text-slate-300 hover:text-[#0ea5e9] transition-colors flex-shrink-0">
                      <LinkIcon size={16} />
                    </a>
                  )}
                  <div className="flex gap-1 flex-shrink-0">
                    <button onClick={() => handleMemberEdit(m)} className="text-slate-400 hover:text-[#0ea5e9] p-1.5 rounded hover:bg-slate-50 transition-colors"><Edit3 size={16} /></button>
                    <button onClick={() => handleMemberDelete(m.id)} className="text-slate-400 hover:text-red-500 p-1.5 rounded hover:bg-slate-50 transition-colors"><Trash2 size={16} /></button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
        {/* ── HALL OF FAME TAB ───────────────────────────────────────── */}
        {activeTab === 'hall_of_fame' && (
          <>
            <div className="flex justify-end mb-6">
              <button onClick={() => { resetHofForm(); setHofModalOpen(true); }}
                className="bg-[#0ea5e9] text-white px-5 py-2.5 rounded-xl font-bold hover:bg-[#0284c7] transition-all flex items-center gap-2 shadow-sm">
                <Plus size={18} /> Add Entry
              </button>
            </div>

            {/* Hall of Fame List */}
            <div className="space-y-3">
              {hofLoading ? (
                <div className="flex justify-center py-24">
                  <div className="w-10 h-10 border-[3px] border-slate-200 border-t-[#0ea5e9] rounded-full animate-spin" />
                </div>
              ) : hofEntries.length === 0 ? (
                <div className="text-center py-20 bg-white rounded-2xl border border-slate-200">
                  <Activity size={36} className="text-slate-300 mx-auto mb-3" />
                  <p className="text-slate-500 font-semibold">No entries yet. Add one above.</p>
                </div>
              ) : hofEntries.map(entry => (
                <div key={entry.id} className="content-auto bg-white border border-slate-200 rounded-xl p-4 flex items-center gap-4 hover:shadow-sm transition-shadow">
                  <MemberAvatar url={entry.photo_url} name={entry.member_name} />
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-0.5">
                      <h3 className="font-bold text-slate-800 text-sm">{entry.member_name}</h3>
                      <span className={`text-[9px] font-bold uppercase tracking-widest px-1.5 py-0.5 rounded ${entry.category === 'achievement' ? 'bg-amber-50 text-amber-700' : 'bg-indigo-50 text-indigo-700'}`}>
                        {entry.category}
                      </span>
                    </div>
                    <p className="text-[#0ea5e9] text-xs font-bold uppercase tracking-widest">{entry.event_name}</p>
                    <p className="text-slate-400 text-xs">Order #{entry.order_index}</p>
                  </div>
                  <div className="flex gap-1 flex-shrink-0">
                    <button onClick={() => handleHofEdit(entry)} className="text-slate-400 hover:text-[#0ea5e9] p-1.5 rounded hover:bg-slate-50 transition-colors"><Edit3 size={16} /></button>
                    <button onClick={() => handleHofDelete(entry.id)} className="text-slate-400 hover:text-red-500 p-1.5 rounded hover:bg-slate-50 transition-colors"><Trash2 size={16} /></button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {/* ── LEGACY TAB ─────────────────────────────────────────── */}
        {activeTab === 'legacy' && (
          <>
            <div className="flex flex-col sm:flex-row justify-between items-center mb-6 gap-4">
              <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
                <input
                  type="text"
                  placeholder="Search by name, company, tenure..."
                  value={legacySearchTerm}
                  onChange={(e) => setLegacySearchTerm(e.target.value)}
                  className="bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-800 focus:border-[#0ea5e9] outline-none w-full sm:w-72"
                />
                <select
                  value={legacyRoleFilter}
                  onChange={(e) => setLegacyRoleFilter(e.target.value as any)}
                  className="bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-800 focus:border-[#0ea5e9] outline-none w-full sm:w-auto cursor-pointer"
                >
                  <option value="all">All Roles</option>
                  <option value="President">Presidents</option>
                  <option value="Vice President">Vice Presidents</option>
                </select>
              </div>
              <button onClick={() => { resetLegacyForm(); setLegacyModalOpen(true); }}
                className="bg-[#0ea5e9] text-white px-5 py-2.5 rounded-xl font-bold hover:bg-[#0284c7] transition-all flex items-center gap-2 shadow-sm w-full sm:w-auto justify-center">
                <Plus size={18} /> Add Legacy Member
              </button>
            </div>

            {/* Legacy Members Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {legacyLoading ? (
                <div className="col-span-full flex justify-center py-24">
                  <div className="w-10 h-10 border-[3px] border-slate-200 border-t-[#0ea5e9] rounded-full animate-spin" />
                </div>
              ) : filteredLegacyMembers.length === 0 ? (
                <div className="col-span-full text-center py-20 bg-white rounded-2xl border border-slate-200">
                  <History size={36} className="text-slate-300 mx-auto mb-3" />
                  <p className="text-slate-500 font-semibold">No legacy members found.</p>
                </div>
              ) : filteredLegacyMembers.map(member => (
                <div key={member.id} className="content-auto bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between hover:shadow-md transition-shadow">
                  <div className="flex items-start gap-4 mb-4">
                    <MemberAvatar url={member.photo_url || null} name={member.name} size="w-14 h-14" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="font-bold text-slate-800 text-base leading-tight truncate">{member.name}</h3>
                        <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${member.role === 'President' ? 'bg-[#0ea5e9]/10 text-[#0ea5e9]' : 'bg-slate-100 text-slate-700'}`}>
                          {member.role}
                        </span>
                      </div>
                      <p className="text-xs font-mono font-semibold text-slate-400 mb-1">Tenure: {member.tenure}</p>
                      <p className="text-xs font-semibold text-slate-700">
                        {member.company_role} @ <span className="text-[#0ea5e9] font-bold">{member.company}</span>
                      </p>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-400">
                    <span>Order #{member.order_index} • {member.location}</span>
                    <div className="flex gap-1">
                      <button onClick={() => handleLegacyEdit(member)} className="text-slate-400 hover:text-[#0ea5e9] p-1.5 rounded hover:bg-slate-50 transition-colors">
                        <Edit3 size={16} />
                      </button>
                      <button onClick={() => handleLegacyDelete(member.id)} className="text-slate-400 hover:text-red-500 p-1.5 rounded hover:bg-slate-50 transition-colors">
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {/* ── SPONSORS TAB ───────────────────────────────────────── */}
        {activeTab === 'sponsors' && (
          <>
            <div className="flex flex-col sm:flex-row justify-between items-center mb-6 gap-4">
              <div className="flex items-center gap-3 w-full sm:w-auto">
                <input
                  type="text"
                  placeholder="Search sponsors by name or website..."
                  value={sponsorsSearchTerm}
                  onChange={(e) => setSponsorsSearchTerm(e.target.value)}
                  className="bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-800 focus:border-[#0ea5e9] outline-none w-full sm:w-80"
                />
                <span className="text-xs font-bold text-slate-400 bg-slate-100 px-3 py-2 rounded-xl whitespace-nowrap">
                  Total: {sponsors.length}
                </span>
              </div>
              <button 
                onClick={() => { resetSponsorForm(); setSponsorModalOpen(true); }}
                className="bg-[#0ea5e9] text-white px-5 py-2.5 rounded-xl font-bold hover:bg-[#0284c7] transition-all flex items-center gap-2 shadow-sm w-full sm:w-auto justify-center"
              >
                <Plus size={18} /> Add Sponsor
              </button>
            </div>

            {/* Sponsors Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
              {sponsorsLoading ? (
                <div className="col-span-full flex justify-center py-24">
                  <div className="w-10 h-10 border-[3px] border-slate-200 border-t-[#0ea5e9] rounded-full animate-spin" />
                </div>
              ) : filteredSponsors.length === 0 ? (
                <div className="col-span-full text-center py-20 bg-white rounded-2xl border border-slate-200">
                  <Award size={36} className="text-slate-300 mx-auto mb-3" />
                  <p className="text-slate-500 font-semibold">No sponsors found. Click "Add Sponsor" above to add one.</p>
                </div>
              ) : filteredSponsors.map(sponsor => {
                const previewImg = toDirectImageUrl(sponsor.logo_url, 320) || sponsor.logo_url;
                return (
                  <div key={sponsor.id} className="content-auto bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between hover:shadow-md transition-shadow group">
                    <div>
                      <div className="h-28 w-full bg-slate-50 border border-slate-100 rounded-xl flex items-center justify-center p-4 mb-4 overflow-hidden group-hover:bg-slate-100/50 transition-colors">
                        <img 
                          src={previewImg} 
                          alt={sponsor.name} 
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="max-h-full max-w-full object-contain"
                          onError={(e) => {
                            (e.currentTarget as HTMLImageElement).src = 'https://placehold.co/200x80?text=Logo+Error';
                          }}
                        />
                      </div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <h3 className="font-bold text-slate-800 text-base leading-tight truncate">{sponsor.name}</h3>
                        <span className="text-[10px] font-mono font-bold text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full shrink-0">
                          #{sponsor.order_index}
                        </span>
                      </div>
                      {sponsor.website_url ? (
                        <a 
                          href={sponsor.website_url} 
                          target="_blank" 
                          rel="noreferrer"
                          className="text-xs text-[#0ea5e9] hover:underline flex items-center gap-1 truncate mb-3"
                        >
                          <Globe size={12} className="shrink-0" />
                          <span className="truncate">{sponsor.website_url.replace(/^https?:\/\//, '')}</span>
                        </a>
                      ) : (
                        <p className="text-xs text-slate-400 mb-3 italic">No website link</p>
                      )}
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-1 text-xs text-slate-400">
                      <button 
                        onClick={() => handleSponsorEdit(sponsor)} 
                        className="text-slate-400 hover:text-[#0ea5e9] p-2 rounded-lg hover:bg-slate-50 transition-colors"
                        title="Edit Sponsor"
                      >
                        <Edit3 size={16} />
                      </button>
                      <button 
                        onClick={() => handleSponsorDelete(sponsor.id)} 
                        className="text-slate-400 hover:text-red-500 p-2 rounded-lg hover:bg-slate-50 transition-colors"
                        title="Delete Sponsor"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* ── APPLICATIONS TAB ───────────────────────────────────── */}
        {activeTab === 'applications' && (
          <>
            {/* Hiring Status Toggle Card */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2.5 mb-1">
                  <h2 className="text-base font-bold text-slate-800">Core Team Hiring</h2>
                  <span
                    className={`text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full ${
                      isHiringOpen
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-red-50 text-red-700 border border-red-200'
                    }`}
                  >
                    {hiringLoading ? 'Checking...' : isHiringOpen ? 'Open' : 'Closed'}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-slate-500">
                  {isHiringOpen
                    ? 'Students can currently apply for the Core Team from the Join page.'
                    : 'Core Team applications are currently disabled on the Join page.'}
                </p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={isHiringOpen}
                disabled={hiringLoading || isUpdatingHiring}
                onClick={handleToggleHiring}
                className={`inline-flex items-center gap-3 px-4 py-2.5 rounded-xl font-bold text-sm transition-all border shrink-0 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                  isHiringOpen
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                    : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                }`}
              >
                <span
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    isHiringOpen ? 'bg-emerald-500' : 'bg-slate-400'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      isHiringOpen ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </span>
                <span>{isUpdatingHiring ? 'Updating...' : isHiringOpen ? 'Hiring On' : 'Hiring Off'}</span>
              </button>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
              {[
                { label: 'Total Applications', value: applications.length, icon: ClipboardList, color: 'text-blue-600 bg-blue-50' },
                { label: 'Pending Review', value: applications.filter(a => !a.status || a.status === 'pending').length, icon: Clock, color: 'text-amber-600 bg-amber-50' },
                { label: 'Shortlisted / Accepted', value: applications.filter(a => a.status === 'shortlisted' || a.status === 'accepted').length, icon: CheckCircle2, color: 'text-emerald-600 bg-emerald-50' },
              ].map(({ label, value, icon: Icon, color }) => (
                <div key={label} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex items-center gap-5">
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${color}`}>
                    <Icon size={24} />
                  </div>
                  <div>
                    <p className="text-slate-500 text-xs font-mono uppercase tracking-widest">{label}</p>
                    <p className="text-3xl font-display font-black text-slate-800">{value}</p>
                  </div>
                </div>
              ))}
            </div>

            {/* Filters & Export */}
            <div className="flex flex-col lg:flex-row justify-between items-stretch lg:items-center mb-6 gap-4">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
                <input
                  type="text"
                  placeholder="Search by name, UID, phone, email, degree, reason..."
                  value={applicationsSearchTerm}
                  onChange={(e) => setApplicationsSearchTerm(e.target.value)}
                  className="bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-800 focus:border-[#0ea5e9] outline-none w-full sm:w-72"
                />
                <select
                  value={applicationsTeamFilter}
                  onChange={(e) => setApplicationsTeamFilter(e.target.value)}
                  className="bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-800 focus:border-[#0ea5e9] outline-none cursor-pointer"
                >
                  <option value="all">All Teams</option>
                  {applicationTeams.map(team => (
                    <option key={team} value={team}>{team}</option>
                  ))}
                </select>
                <select
                  value={applicationsStatusFilter}
                  onChange={(e) => setApplicationsStatusFilter(e.target.value)}
                  className="bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-800 focus:border-[#0ea5e9] outline-none cursor-pointer"
                >
                  <option value="all">All Statuses</option>
                  <option value="pending">Pending</option>
                  <option value="reviewed">Reviewed</option>
                  <option value="shortlisted">Shortlisted</option>
                  <option value="accepted">Accepted</option>
                  <option value="rejected">Rejected</option>
                </select>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={handleExportApplicationsCsv}
                  className="bg-[#0ea5e9] text-white px-5 py-2.5 rounded-xl font-bold hover:bg-[#0284c7] transition-all flex items-center justify-center gap-2 shadow-sm"
                >
                  <Download size={18} /> Export CSV
                </button>
                {filteredApplications.length > 0 && (
                  <button
                    onClick={handleBulkDeleteApplications}
                    className="bg-red-50 text-red-600 border border-red-200 px-4 py-2.5 rounded-xl font-bold hover:bg-red-600 hover:text-white transition-all flex items-center justify-center gap-2"
                    title="Delete currently listed applications"
                  >
                    <Trash2 size={17} /> Delete {applicationsSearchTerm.trim() || applicationsTeamFilter !== 'all' || applicationsStatusFilter !== 'all' ? `Filtered (${filteredApplications.length})` : 'All'}
                  </button>
                )}
              </div>
            </div>

            {/* Applications List */}
            <div className="space-y-4">
              {applicationsLoading ? (
                <div className="flex justify-center py-24">
                  <div className="w-10 h-10 border-[3px] border-slate-200 border-t-[#0ea5e9] rounded-full animate-spin" />
                </div>
              ) : filteredApplications.length === 0 ? (
                <div className="text-center py-20 bg-white rounded-2xl border border-slate-200">
                  <ClipboardList size={36} className="text-slate-300 mx-auto mb-3" />
                  <p className="text-slate-500 font-semibold">No core team applications found.</p>
                </div>
              ) : filteredApplications.map(app => {
                const statusVal = (app.status || 'pending').toLowerCase();
                const statusColors: Record<string, string> = {
                  pending: 'bg-amber-50 text-amber-700 border-amber-200',
                  reviewed: 'bg-blue-50 text-blue-700 border-blue-200',
                  shortlisted: 'bg-indigo-50 text-indigo-700 border-indigo-200',
                  accepted: 'bg-emerald-50 text-emerald-700 border-emerald-200',
                  rejected: 'bg-red-50 text-red-700 border-red-200',
                };
                return (
                  <div key={app.id} className="content-auto bg-white border border-slate-200 rounded-2xl p-5 hover:shadow-sm transition-shadow">
                    <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                      <div className="space-y-2 flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2.5">
                          {app.name && (
                            <span className="font-bold text-slate-900 text-base">{app.name}</span>
                          )}
                          <span className="font-mono font-bold text-slate-700 text-sm bg-slate-100 px-2.5 py-0.5 rounded-full">{app.uid}</span>
                          {(app.team || '')
                            .split(',')
                            .map((t) => t.trim())
                            .filter(Boolean)
                            .map((teamName) => (
                              <span key={teamName} className="text-xs font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#0ea5e9]/10 text-[#0ea5e9]">
                                {teamName}
                              </span>
                            ))}
                          <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600">
                            {app.year} · {app.degree}
                          </span>
                          {app.created_at && (
                            <span className="text-xs text-slate-400">
                              {new Date(app.created_at).toLocaleString()}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-4 text-sm text-slate-600">
                          {app.phone && (
                            <a href={`tel:${app.phone.replace(/[^\d+]/g, '')}`} className="inline-flex items-center gap-1.5 text-slate-700 hover:text-[#0ea5e9] font-medium">
                              <Phone size={14} /> {app.phone}
                            </a>
                          )}
                          <a href={`mailto:${app.email}`} className="inline-flex items-center gap-1.5 text-[#0ea5e9] hover:underline font-medium">
                            <Mail size={14} /> {app.email}
                          </a>
                          {(() => {
                            const resumeHref = resolveResumeUrl(app.resume);
                            if (!resumeHref) return null;
                            return (
                              <a href={resumeHref} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-slate-700 hover:text-[#0ea5e9] font-medium">
                                <ExternalLink size={14} /> {extractResumeStoragePath(app.resume) ? 'View Uploaded Resume' : 'View Resume'}
                              </a>
                            );
                          })()}
                        </div>

                        <div className="bg-slate-50 border border-slate-100 rounded-xl p-3.5 text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
                          {app.reason}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <select
                          value={statusVal}
                          onChange={(e) => handleApplicationStatusChange(app.id, e.target.value)}
                          className={`text-xs font-bold uppercase tracking-wider px-3 py-2 rounded-xl border outline-none cursor-pointer ${statusColors[statusVal] || statusColors.pending}`}
                        >
                          <option value="pending">Pending</option>
                          <option value="reviewed">Reviewed</option>
                          <option value="shortlisted">Shortlisted</option>
                          <option value="accepted">Accepted</option>
                          <option value="rejected">Rejected</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => openPersonalEmailModal(app)}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0ea5e9] hover:text-white hover:bg-[#0ea5e9] border border-[#0ea5e9]/30 px-3 py-2 rounded-xl transition-colors"
                          title={`Send personal email to ${app.email}`}
                        >
                          <Send size={14} /> Email
                        </button>
                        <button
                          onClick={() => handleApplicationDelete(app.id, app.uid)}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-500 hover:text-white hover:bg-red-500 border border-red-200 px-3 py-2 rounded-xl transition-colors"
                          title="Delete Application"
                        >
                          <Trash2 size={15} /> Delete
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* ── EVENT MODAL ──────────────────────────────────────── */}
      <AnimatePresence>
        {eventModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setEventModalOpen(false)}
              className="absolute inset-0 bg-slate-900/50" />
            <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.98 }} transition={{ duration: 0.14, ease: 'easeOut' }}
              className="relative w-full max-w-3xl bg-white rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
              <div className="bg-white border-b border-slate-200 p-5 flex justify-between items-center shrink-0">
                <h2 className="text-xl font-display font-bold text-slate-800">{editingEventId ? 'Edit Event' : 'Create Event'}</h2>
                <button onClick={() => { setEventModalOpen(false); resetEventForm(); }} className="text-slate-400 hover:text-slate-600"><X size={22} /></button>
              </div>
              <div className="p-6 overflow-y-auto flex-1">
                <form id="event-form" onSubmit={handleEventSubmit} className="space-y-5">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">Event Name *</label>
                      <input required type="text" value={eventForm.name || ''} onChange={e => setEventForm({ ...eventForm, name: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-800 focus:border-[#0ea5e9] focus:ring-2 focus:ring-[#0ea5e9]/20 outline-none" />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">Event Type *</label>
                      <input required type="text" value={eventForm.type || ''} onChange={e => setEventForm({ ...eventForm, type: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-800 focus:border-[#0ea5e9] focus:ring-2 focus:ring-[#0ea5e9]/20 outline-none" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1.5">Description *</label>
                    <textarea required rows={3} value={eventForm.description || ''} onChange={e => setEventForm({ ...eventForm, description: e.target.value })}
                      placeholder="Detailed overview of the event, agenda, highlights..."
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-800 focus:border-[#0ea5e9] focus:ring-2 focus:ring-[#0ea5e9]/20 outline-none resize-none" />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5 flex items-center justify-between">
                        <span>Event Website <span className="text-slate-400 font-normal">(Optional)</span></span>
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                          <Globe size={18} />
                        </div>
                        <input 
                          type="url" 
                          value={eventForm.website_url || ''} 
                          onChange={e => setEventForm({ ...eventForm, website_url: e.target.value })}
                          placeholder="https://... (e.g. hackathon site, event portal)"
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl py-3 pl-10 pr-3 text-slate-800 focus:border-[#0ea5e9] focus:ring-2 focus:ring-[#0ea5e9]/20 outline-none text-sm" 
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5 flex items-center justify-between">
                        <span>Website Title / Label <span className="text-slate-400 font-normal">(Optional)</span></span>
                      </label>
                      <input 
                        type="text" 
                        value={eventForm.website_label || ''} 
                        onChange={e => setEventForm({ ...eventForm, website_label: e.target.value })}
                        placeholder="e.g. Hackathon Portal, Event Guidelines, Devpost"
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-800 focus:border-[#0ea5e9] focus:ring-2 focus:ring-[#0ea5e9]/20 outline-none text-sm" 
                      />
                    </div>
                    <p className="text-[11px] text-slate-400 -mt-2.5 col-span-full">
                      Customize what to display instead of "Official Event Website" (e.g. "Devpost Page", "Hackathon Portal", "Event Guide").
                    </p>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">Start Date & Time *</label>
                      <input required type="datetime-local" value={eventForm.event_date || ''} onChange={e => setEventForm({ ...eventForm, event_date: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-800 focus:border-[#0ea5e9] outline-none" />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">End Date & Time (Optional)</label>
                      <input type="datetime-local" value={eventForm.end_date || ''} onChange={e => setEventForm({ ...eventForm, end_date: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-800 focus:border-[#0ea5e9] outline-none" />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">Status *</label>
                      <select required value={eventForm.status || 'upcoming'} onChange={e => setEventForm({ ...eventForm, status: e.target.value as 'upcoming' | 'completed' })}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-800 focus:border-[#0ea5e9] outline-none">
                        <option value="upcoming">Upcoming (Ongoing)</option>
                        <option value="completed">Completed</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">Partnerships</label>
                      <input type="text" value={eventForm.partnerships || ''} onChange={e => setEventForm({ ...eventForm, partnerships: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-800 focus:border-[#0ea5e9] outline-none" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1.5 flex items-center justify-between">
                      <span>Registration Website / Form Link <span className="text-slate-400 font-normal">(Optional)</span></span>
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                        <LinkIcon size={18} />
                      </div>
                      <input 
                        type="url" 
                        value={eventForm.registration_link || ''} 
                        onChange={e => setEventForm({ ...eventForm, registration_link: e.target.value })}
                        placeholder="https://... (e.g. Google Form, Unstop, Devfolio, or ticket registration link)"
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl py-3 pl-10 pr-3 text-slate-800 focus:border-[#0ea5e9] outline-none text-sm" 
                      />
                    </div>
                    
                    <div className="flex items-center gap-2.5 mt-2.5">
                      <input 
                        type="checkbox" 
                        id="show_external_website"
                        checked={eventForm.show_external_website ?? false}
                        onChange={e => setEventForm({ ...eventForm, show_external_website: e.target.checked })}
                        className="w-4 h-4 text-[#0ea5e9] rounded border-slate-300 focus:ring-[#0ea5e9] cursor-pointer"
                      />
                      <label htmlFor="show_external_website" className="text-xs font-semibold text-slate-700 cursor-pointer">
                        Keep "Visit Event Website" button visible when this event is Completed
                      </label>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div className="md:col-span-2">
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">Venue</label>
                      <input type="text" value={eventForm.venue || ''} onChange={e => setEventForm({ ...eventForm, venue: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-800 focus:border-[#0ea5e9] outline-none" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1.5">Why Participate? (Optional)</label>
                    <textarea rows={3} value={eventForm.why_participate || ''} onChange={e => setEventForm({ ...eventForm, why_participate: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-800 focus:border-[#0ea5e9] outline-none resize-y" />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1.5">Eligibility (Optional)</label>
                    <textarea rows={2} value={eventForm.eligibility || ''} onChange={e => setEventForm({ ...eventForm, eligibility: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-800 focus:border-[#0ea5e9] outline-none resize-y" />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1.5">Rules & Guidelines (Optional)</label>
                    <textarea rows={3} value={eventForm.rules_guidelines || ''} onChange={e => setEventForm({ ...eventForm, rules_guidelines: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-800 focus:border-[#0ea5e9] outline-none resize-y" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                      <label className="block text-sm font-semibold text-slate-700">
                        Event Gallery Photos
                      </label>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handleExtractDriveFolder}
                          disabled={isExtractingFolder || !eventForm.gallery_urls}
                          className="text-xs font-bold text-amber-700 hover:text-amber-800 flex items-center gap-1 bg-amber-50 hover:bg-amber-100 px-2.5 py-1 rounded-lg border border-amber-200 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                          title="Extract all photos from the pasted Google Drive folder link"
                        >
                          <Zap size={12} className={isExtractingFolder ? 'animate-spin' : ''} />
                          <span>{isExtractingFolder ? 'Extracting...' : '⚡ Extract Drive Photos'}</span>
                        </button>

                        <label className="cursor-pointer text-xs font-bold text-[#0ea5e9] hover:text-[#0284c7] flex items-center gap-1 bg-sky-50 hover:bg-sky-100 px-2.5 py-1 rounded-lg border border-sky-200 transition-colors">
                          <Upload size={12} />
                          <span>{isUploadingGallery ? 'Uploading...' : '+ Upload Photos'}</span>
                          <input 
                            type="file" 
                            multiple 
                            accept="image/*" 
                            className="hidden" 
                            disabled={isUploadingGallery}
                            onChange={handleMultipleGalleryUpload} 
                          />
                        </label>
                      </div>
                    </div>
                    <textarea 
                      rows={2} 
                      value={eventForm.gallery_urls || ''} 
                      onChange={e => setEventForm({ ...eventForm, gallery_urls: e.target.value })}
                      placeholder="Paste single Google Drive folder link (e.g. https://drive.google.com/drive/folders/...) or image links"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-800 focus:border-[#0ea5e9] focus:ring-2 focus:ring-[#0ea5e9]/20 outline-none resize-y text-xs font-mono" 
                    />
                    <p className="text-[11px] text-slate-400 mt-1">
                      💡 <strong>Super Simple:</strong> Paste your Google Drive folder link here and click <strong>⚡ Extract Drive Photos</strong>, or just leave the folder link and the event page will automatically extract and display the photos directly on the website!
                    </p>
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1.5">Poster Image *</label>
                    <div className="border-2 border-dashed border-slate-200 bg-slate-50 rounded-xl p-8 flex flex-col items-center justify-center text-center relative hover:bg-slate-100 transition-colors h-40">
                      {previewUrl ? (
                        <div className="absolute inset-0 p-2"><div className="w-full h-full rounded-lg overflow-hidden">
                          <img src={previewUrl} alt="Preview" className="w-full h-full object-cover" />
                        </div></div>
                      ) : (
                        <><ImageIcon size={28} className="text-slate-300 mb-2" /><p className="text-sm text-slate-400">Click to upload image</p></>
                      )}
                      <input required={!eventForm.poster_url} type="file" accept="image/*" onChange={handleFileChange}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" />
                    </div>
                  </div>
                </form>
              </div>
              <div className="bg-slate-50 border-t border-slate-200 p-5 flex justify-end gap-3 shrink-0">
                <button type="button" onClick={() => { setEventModalOpen(false); resetEventForm(); }}
                  className="px-5 py-2.5 font-semibold text-slate-600 hover:bg-slate-200 rounded-xl transition-all">Cancel</button>
                <button type="submit" form="event-form" disabled={isUploading || isEventDetailsLoading}
                  className="px-6 py-2.5 bg-[#0ea5e9] text-white font-semibold rounded-xl hover:bg-[#0284c7] transition-all flex items-center gap-2 shadow-sm disabled:opacity-50">
                  {isUploading ? 'Saving...' : isEventDetailsLoading ? 'Loading details...' : (editingEventId ? 'Update Event' : 'Publish Event')}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── MEMBER MODAL ─────────────────────────────────────── */}
      <AnimatePresence>
        {memberModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setMemberModalOpen(false)}
              className="absolute inset-0 bg-slate-900/50" />
            <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.98 }} transition={{ duration: 0.14, ease: 'easeOut' }}
              className="relative w-full max-w-2xl bg-white rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
              <div className="bg-white border-b border-slate-200 p-5 flex justify-between items-center shrink-0">
                <h2 className="text-xl font-display font-bold text-slate-800">{editingMemberId ? 'Edit Member' : 'Add Member'}</h2>
                <button onClick={() => { setMemberModalOpen(false); resetMemberForm(); }} className="text-slate-400 hover:text-slate-600"><X size={22} /></button>
              </div>
              <div className="p-6 overflow-y-auto flex-1">
                <form id="member-form" onSubmit={handleMemberSubmit} className="space-y-5">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">Full Name *</label>
                      <input required type="text" value={memberForm.name || ''} onChange={e => setMemberForm({ ...memberForm, name: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-800 focus:border-[#0ea5e9] focus:ring-2 focus:ring-[#0ea5e9]/20 outline-none" />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">Role Title <span className="text-slate-400 font-normal">(Leave blank for default)</span></label>
                      <input type="text" placeholder='e.g. "Technical Lead"' value={memberForm.role || ''} onChange={e => setMemberForm({ ...memberForm, role: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-800 focus:border-[#0ea5e9] focus:ring-2 focus:ring-[#0ea5e9]/20 outline-none" />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">Role Category *</label>
                      <select required value={memberForm.role_category || 'member'}
                        onChange={e => setMemberForm({ ...memberForm, role_category: e.target.value as Member['role_category'] })}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-800 focus:border-[#0ea5e9] outline-none">
                        {ROLE_CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">Batch Year *</label>
                      <input required type="text" placeholder="e.g. 2026-27" value={memberForm.batch_year || ''} onChange={e => setMemberForm({ ...memberForm, batch_year: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-800 focus:border-[#0ea5e9] outline-none" />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">Order Index</label>
                      <input type="number" min={0} value={memberForm.order_index ?? 0} onChange={e => setMemberForm({ ...memberForm, order_index: parseInt(e.target.value) || 0 })}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-800 focus:border-[#0ea5e9] outline-none" />
                    </div>
                    <div className="flex items-center gap-4 pt-7">
                      <label className="flex items-center gap-3 cursor-pointer select-none">
                        <div className="relative">
                          <input type="checkbox" className="sr-only" checked={memberForm.is_current ?? true}
                            onChange={e => setMemberForm({ ...memberForm, is_current: e.target.checked })} />
                          <div className={`w-12 h-6 rounded-full transition-colors ${memberForm.is_current ? 'bg-[#0ea5e9]' : 'bg-slate-200'}`} />
                          <div className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${memberForm.is_current ? 'translate-x-6' : 'translate-x-0'}`} />
                        </div>
                        <span className="text-sm font-semibold text-slate-700">Current Member</span>
                      </label>
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                      Photo URL <span className="text-slate-400 font-normal">(Google Drive share link)</span>
                    </label>
                    <input type="url" placeholder="https://drive.google.com/file/d/..."
                      value={memberForm.photo_url || ''} onChange={e => {
                        const v = e.target.value;
                        setMemberForm({ ...memberForm, photo_url: v });
                        setMemberPhotoPreview(toDirectImageUrl(v));
                      }}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-800 focus:border-[#0ea5e9] focus:ring-2 focus:ring-[#0ea5e9]/20 outline-none" />
                    {memberPhotoPreview && (
                      <div className="mt-3 flex items-center gap-3">
                        <div className="w-14 h-14 rounded-full overflow-hidden border border-slate-200 bg-slate-100">
                          <img src={memberPhotoPreview} alt="Preview" className="w-full h-full object-cover"
                            onError={() => setMemberPhotoPreview(null)} />
                        </div>
                        <span className="text-xs text-slate-400">Preview — if broken, check your Drive sharing permissions</span>
                      </div>
                    )}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">LinkedIn URL</label>
                      <input type="url" placeholder="https://linkedin.com/in/..."
                        value={memberForm.linkedin_url || ''} onChange={e => setMemberForm({ ...memberForm, linkedin_url: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-800 focus:border-[#0ea5e9] outline-none" />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">Instagram URL</label>
                      <input type="url" placeholder="https://instagram.com/..."
                        value={memberForm.instagram_url || ''} onChange={e => setMemberForm({ ...memberForm, instagram_url: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-800 focus:border-[#0ea5e9] outline-none" />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">Email Address</label>
                      <input type="email" placeholder="name@example.com"
                        pattern="[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}"
                        title="Please enter a valid email address (e.g. name@example.com)"
                        value={memberForm.email || ''} onChange={e => setMemberForm({ ...memberForm, email: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-800 focus:border-[#0ea5e9] outline-none" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1.5">Short Bio</label>
                    <textarea rows={2} value={memberForm.bio || ''} onChange={e => setMemberForm({ ...memberForm, bio: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-800 focus:border-[#0ea5e9] outline-none resize-none" />
                  </div>
                </form>
              </div>
              <div className="bg-slate-50 border-t border-slate-200 p-5 flex justify-end gap-3 shrink-0">
                <button type="button" onClick={() => { setMemberModalOpen(false); resetMemberForm(); }}
                  className="px-5 py-2.5 font-semibold text-slate-600 hover:bg-slate-200 rounded-xl transition-all">Cancel</button>
                <button type="submit" form="member-form" disabled={isMemberSaving}
                  className="px-6 py-2.5 bg-[#0ea5e9] text-white font-semibold rounded-xl hover:bg-[#0284c7] transition-all shadow-sm disabled:opacity-50 disabled:cursor-not-allowed">
                  {isMemberSaving ? 'Saving...' : (editingMemberId ? 'Update Member' : 'Add Member')}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      {/* ── HOF MODAL ───────────────────────────────────────── */}
      <AnimatePresence>
        {hofModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setHofModalOpen(false)}
              className="absolute inset-0 bg-slate-900/50" />
            <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.98 }} transition={{ duration: 0.14, ease: 'easeOut' }}
              className="relative w-full max-w-2xl bg-white rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
              <div className="bg-white border-b border-slate-200 p-5 flex justify-between items-center shrink-0">
                <h2 className="text-xl font-display font-bold text-slate-800">{editingHofId ? 'Edit Entry' : 'Add Entry'}</h2>
                <button onClick={() => { setHofModalOpen(false); resetHofForm(); }} className="text-slate-400 hover:text-slate-600"><X size={22} /></button>
              </div>
              <div className="p-6 overflow-y-auto flex-1">
                <form id="hof-form" onSubmit={handleHofSubmit} className="space-y-5">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">Member Name *</label>
                      <input required type="text" value={hofForm.member_name || ''} onChange={e => setHofForm({ ...hofForm, member_name: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-800 focus:border-[#0ea5e9] focus:ring-2 focus:ring-[#0ea5e9]/20 outline-none" />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">Event Name *</label>
                      <input required type="text" value={hofForm.event_name || ''} onChange={e => setHofForm({ ...hofForm, event_name: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-800 focus:border-[#0ea5e9] focus:ring-2 focus:ring-[#0ea5e9]/20 outline-none" />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">Category *</label>
                      <select required value={hofForm.category || 'achievement'}
                        onChange={e => setHofForm({ ...hofForm, category: e.target.value as 'achievement' | 'representation' })}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-800 focus:border-[#0ea5e9] outline-none">
                        <option value="achievement">Achievement</option>
                        <option value="representation">Representation</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">Order Index</label>
                      <input type="number" min={0} value={hofForm.order_index ?? 0} onChange={e => setHofForm({ ...hofForm, order_index: parseInt(e.target.value) || 0 })}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-800 focus:border-[#0ea5e9] outline-none" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                      Photo URL <span className="text-slate-400 font-normal">(Google Drive share link)</span>
                    </label>
                    <input type="url" placeholder="https://drive.google.com/file/d/..."
                      value={hofForm.photo_url || ''} onChange={e => {
                        const v = e.target.value;
                        setHofForm({ ...hofForm, photo_url: v });
                        setHofPhotoPreview(toDirectImageUrl(v));
                      }}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-800 focus:border-[#0ea5e9] focus:ring-2 focus:ring-[#0ea5e9]/20 outline-none" />
                    {hofPhotoPreview && (
                      <div className="mt-3 flex items-center gap-3">
                        <div className="w-14 h-14 rounded-full overflow-hidden border border-slate-200 bg-slate-100">
                          <img src={hofPhotoPreview} alt="Preview" className="w-full h-full object-cover"
                            onError={() => setHofPhotoPreview(null)} />
                        </div>
                        <span className="text-xs text-slate-400">Preview — if broken, check your Drive sharing permissions</span>
                      </div>
                    )}
                  </div>
                </form>
              </div>
              <div className="bg-slate-50 border-t border-slate-200 p-5 flex justify-end gap-3 shrink-0">
                <button type="button" onClick={() => { setHofModalOpen(false); resetHofForm(); }}
                  className="px-5 py-2.5 font-semibold text-slate-600 hover:bg-slate-200 rounded-xl transition-all">Cancel</button>
                <button type="submit" form="hof-form" disabled={isHofSaving}
                  className="px-6 py-2.5 bg-[#0ea5e9] text-white font-semibold rounded-xl hover:bg-[#0284c7] transition-all shadow-sm disabled:opacity-50 disabled:cursor-not-allowed">
                  {isHofSaving ? 'Saving...' : (editingHofId ? 'Update Entry' : 'Add Entry')}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── LEGACY MODAL ─────────────────────────────────────── */}
      <AnimatePresence>
        {legacyModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => { setLegacyModalOpen(false); resetLegacyForm(); }}
              className="absolute inset-0 bg-slate-900/50" />
            <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.98 }} transition={{ duration: 0.14, ease: 'easeOut' }}
              className="relative w-full max-w-2xl bg-white rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
              <div className="bg-white border-b border-slate-200 p-5 flex justify-between items-center shrink-0">
                <h2 className="text-xl font-display font-bold text-slate-800">
                  {editingLegacyId ? 'Edit Legacy Member' : 'Add Legacy Member'}
                </h2>
                <button onClick={() => { setLegacyModalOpen(false); resetLegacyForm(); }} className="text-slate-400 hover:text-slate-600"><X size={22} /></button>
              </div>
              <div className="p-6 overflow-y-auto flex-1">
                <form id="legacy-form" onSubmit={handleLegacySubmit} className="space-y-5">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">Full Name *</label>
                      <input required type="text" value={legacyForm.name || ''} onChange={e => setLegacyForm({ ...legacyForm, name: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-800 focus:border-[#0ea5e9] outline-none" />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">Role *</label>
                      <select required value={legacyForm.role || 'President'}
                        onChange={e => setLegacyForm({ ...legacyForm, role: e.target.value as 'President' | 'Vice President' })}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-800 focus:border-[#0ea5e9] outline-none">
                        <option value="President">President (1 per tenure)</option>
                        <option value="Vice President">Vice President (Up to 2 per tenure)</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">Tenure / Graduation Year *</label>
                      <input required type="text" placeholder="e.g. 2023 - 2024 or 2024" value={legacyForm.tenure || ''} onChange={e => setLegacyForm({ ...legacyForm, tenure: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-800 focus:border-[#0ea5e9] outline-none" />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">Order Index</label>
                      <input type="number" min={0} value={legacyForm.order_index ?? 0} onChange={e => setLegacyForm({ ...legacyForm, order_index: parseInt(e.target.value) || 0 })}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-800 focus:border-[#0ea5e9] outline-none" />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">Placed Company *</label>
                      <input required type="text" placeholder="e.g. Amazon / Microsoft" value={legacyForm.company || ''} onChange={e => setLegacyForm({ ...legacyForm, company: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-800 focus:border-[#0ea5e9] outline-none" />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">Company Role *</label>
                      <input required type="text" placeholder="e.g. SDE II / Cloud Engineer" value={legacyForm.company_role || ''} onChange={e => setLegacyForm({ ...legacyForm, company_role: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-800 focus:border-[#0ea5e9] outline-none" />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">Location *</label>
                      <input required type="text" placeholder="e.g. Bengaluru, India" value={legacyForm.location || ''} onChange={e => setLegacyForm({ ...legacyForm, location: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-800 focus:border-[#0ea5e9] outline-none" />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                        Photo URL <span className="text-slate-400 font-normal">(Google Drive link)</span>
                      </label>
                      <input type="url" placeholder="https://drive.google.com/file/d/..."
                        value={legacyForm.photo_url || ''} onChange={e => {
                          const v = e.target.value;
                          setLegacyForm({ ...legacyForm, photo_url: v });
                          setLegacyPhotoPreview(toDirectImageUrl(v));
                        }}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-800 focus:border-[#0ea5e9] outline-none" />
                      {legacyPhotoPreview && (
                        <div className="mt-3 flex items-center gap-3">
                          <div className="w-12 h-12 rounded-full overflow-hidden border border-slate-200 bg-slate-100">
                            <img src={legacyPhotoPreview} alt="Preview" className="w-full h-full object-cover"
                              onError={() => setLegacyPhotoPreview(null)} />
                          </div>
                          <span className="text-xs text-slate-400">Photo preview</span>
                        </div>
                      )}
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">LinkedIn URL <span className="text-slate-400 font-normal">(Optional)</span></label>
                      <input type="url" placeholder="https://linkedin.com/in/..."
                        value={legacyForm.linkedin_url || ''} onChange={e => setLegacyForm({ ...legacyForm, linkedin_url: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-800 focus:border-[#0ea5e9] outline-none" />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1.5">Personal Quote <span className="text-slate-400 font-normal">(Optional)</span></label>
                    <input type="text" placeholder='e.g. "Community impact comes from building platforms..."'
                      value={legacyForm.quote || ''} onChange={e => setLegacyForm({ ...legacyForm, quote: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-800 focus:border-[#0ea5e9] outline-none" />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1.5">Overview / Bio *</label>
                    <textarea rows={3} required value={legacyForm.bio || ''} onChange={e => setLegacyForm({ ...legacyForm, bio: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-800 focus:border-[#0ea5e9] outline-none resize-none" />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                      Key Contributions & Impact <span className="text-slate-400 font-normal">(One achievement per line)</span>
                    </label>
                    <textarea rows={3} placeholder="Engineered chapter expansion to 1500+ members&#10;Organized CU Tech Innovate Hackathon&#10;Established AWS mentorship labs"
                      value={legacyForm.key_contributions || ''} onChange={e => setLegacyForm({ ...legacyForm, key_contributions: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-800 focus:border-[#0ea5e9] outline-none resize-none font-mono text-xs" />
                  </div>
                </form>
              </div>
              <div className="bg-slate-50 border-t border-slate-200 p-5 flex justify-end gap-3 shrink-0">
                <button type="button" onClick={() => { setLegacyModalOpen(false); resetLegacyForm(); }}
                  className="px-5 py-2.5 font-semibold text-slate-600 hover:bg-slate-200 rounded-xl transition-all">Cancel</button>
                <button type="submit" form="legacy-form" disabled={isLegacySaving}
                  className="px-6 py-2.5 bg-[#0ea5e9] text-white font-semibold rounded-xl hover:bg-[#0284c7] transition-all shadow-sm disabled:opacity-50 disabled:cursor-not-allowed">
                  {isLegacySaving ? 'Saving...' : (editingLegacyId ? 'Update Legacy Member' : 'Add Legacy Member')}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── SPONSOR MODAL ─────────────────────────────────────── */}
      <AnimatePresence>
        {sponsorModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => { setSponsorModalOpen(false); resetSponsorForm(); }}
              className="absolute inset-0 bg-slate-900/50" />
            <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.98 }} transition={{ duration: 0.14, ease: 'easeOut' }}
              className="relative w-full max-w-xl bg-white rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
              <div className="bg-white border-b border-slate-200 p-5 flex justify-between items-center shrink-0">
                <h2 className="text-xl font-display font-bold text-slate-800">{editingSponsorId ? 'Edit Sponsor' : 'Add Sponsor'}</h2>
                <button onClick={() => { setSponsorModalOpen(false); resetSponsorForm(); }} className="text-slate-400 hover:text-slate-600"><X size={22} /></button>
              </div>
              <div className="p-6 overflow-y-auto flex-1">
                <form id="sponsor-form" onSubmit={handleSponsorSubmit} className="space-y-5">
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1.5">Sponsor / Company Name *</label>
                    <input required type="text" placeholder='e.g. "Amazon Web Services", "GeeksforGeeks"'
                      value={sponsorForm.name || ''} onChange={e => setSponsorForm({ ...sponsorForm, name: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-800 focus:border-[#0ea5e9] outline-none" />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                      Upload Logo Image <span className="text-slate-400 font-normal">(PNG, WEBP, SVG, JPEG - Max 5MB)</span>
                    </label>
                    <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={handleSponsorFileChange}
                      className="w-full text-sm text-slate-500 file:mr-4 file:py-2.5 file:px-4 file:rounded-xl file:border-0 file:text-sm file:font-semibold file:bg-[#0ea5e9]/10 file:text-[#0ea5e9] hover:file:bg-[#0ea5e9]/20 cursor-pointer" />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                      Or Logo URL <span className="text-slate-400 font-normal">(Direct image URL or Google Drive link)</span>
                    </label>
                    <input type="url" placeholder="https://..."
                      value={sponsorForm.logo_url || ''} 
                      onChange={e => {
                        const v = e.target.value;
                        setSponsorForm({ ...sponsorForm, logo_url: v });
                        if (!sponsorFile) setSponsorLogoPreview(toDirectImageUrl(v) || v);
                      }}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-800 focus:border-[#0ea5e9] outline-none" />
                  </div>

                  {sponsorLogoPreview && (
                    <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                      <p className="text-xs font-semibold text-slate-500 mb-2">Logo Preview:</p>
                      <div className="h-24 max-w-[240px] bg-white border border-slate-200 rounded-lg flex items-center justify-center p-3 overflow-hidden">
                        <img src={sponsorLogoPreview} alt="Preview" className="max-h-full max-w-full object-contain"
                          onError={() => setSponsorLogoPreview(null)} />
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">Website URL <span className="text-slate-400 font-normal">(Optional)</span></label>
                      <input type="url" placeholder="https://company.com"
                        value={sponsorForm.website_url || ''} onChange={e => setSponsorForm({ ...sponsorForm, website_url: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-800 focus:border-[#0ea5e9] outline-none" />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">Order Index <span className="text-slate-400 font-normal">(Lower shows first)</span></label>
                      <input type="number" min="0" value={sponsorForm.order_index ?? 0}
                        onChange={e => setSponsorForm({ ...sponsorForm, order_index: parseInt(e.target.value) || 0 })}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-800 focus:border-[#0ea5e9] outline-none" />
                    </div>
                  </div>
                </form>
              </div>
              <div className="bg-slate-50 border-t border-slate-200 p-5 flex justify-end gap-3 shrink-0">
                <button type="button" onClick={() => { setSponsorModalOpen(false); resetSponsorForm(); }}
                  className="px-5 py-2.5 font-semibold text-slate-600 hover:bg-slate-200 rounded-xl transition-all">Cancel</button>
                <button type="submit" form="sponsor-form" disabled={isSponsorSaving}
                  className="px-6 py-2.5 bg-[#0ea5e9] text-white font-semibold rounded-xl hover:bg-[#0284c7] transition-all shadow-sm disabled:opacity-50 disabled:cursor-not-allowed">
                  {isSponsorSaving ? 'Saving...' : (editingSponsorId ? 'Update Sponsor' : 'Add Sponsor')}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── PERSONAL EMAIL MODAL ──────────────────────────────────────── */}
      <AnimatePresence>
        {emailModalApp && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={closePersonalEmailModal}
              className="absolute inset-0 bg-slate-900/50"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.14, ease: 'easeOut' }}
              className="relative w-full max-w-2xl bg-white rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[90vh]"
            >
              <div className="bg-white border-b border-slate-200 p-5 flex justify-between items-center shrink-0">
                <div>
                  <h2 className="text-xl font-display font-bold text-slate-800 flex items-center gap-2">
                    <Mail size={20} className="text-[#0ea5e9]" /> Send Personal Email
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    To <span className="font-semibold text-slate-700">{emailModalApp.name || emailModalApp.uid}</span> ({emailModalApp.email})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={closePersonalEmailModal}
                  disabled={isSendingEmail}
                  className="text-slate-400 hover:text-slate-600 disabled:opacity-40"
                >
                  <X size={22} />
                </button>
              </div>

              <div className="p-6 overflow-y-auto flex-1">
                <form id="personal-email-form" onSubmit={handleSendPersonalEmail} className="space-y-4">
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                    <div>
                      <span className="font-semibold text-slate-700">UID:</span> {emailModalApp.uid}
                      {emailModalApp.team && (
                        <>
                          {' · '}
                          <span className="font-semibold text-slate-700">Team(s):</span> {emailModalApp.team}
                        </>
                      )}
                    </div>
                    <span className="text-slate-400">Sent via club Gmail</span>
                  </div>

                  <div>
                    <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                      Quick Templates (editable)
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => applyEmailTemplate('interview', emailModalApp)}
                        className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:border-[#0ea5e9] hover:text-[#0ea5e9] transition-colors"
                      >
                        Interview Invite
                      </button>
                      <button
                        type="button"
                        onClick={() => applyEmailTemplate('shortlisted', emailModalApp)}
                        className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:border-[#0ea5e9] hover:text-[#0ea5e9] transition-colors"
                      >
                        Shortlisted
                      </button>
                      <button
                        type="button"
                        onClick={() => applyEmailTemplate('accepted', emailModalApp)}
                        className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:border-[#0ea5e9] hover:text-[#0ea5e9] transition-colors"
                      >
                        Welcome / Accepted
                      </button>
                      <button
                        type="button"
                        onClick={() => applyEmailTemplate('custom', emailModalApp)}
                        className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:border-slate-400 text-slate-600 transition-colors"
                      >
                        Clear Message
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1.5">Subject *</label>
                    <input
                      type="text"
                      required
                      maxLength={200}
                      value={emailSubject}
                      onChange={(e) => setEmailSubject(e.target.value)}
                      placeholder="Subject line..."
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-800 focus:border-[#0ea5e9] outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1.5">Message *</label>
                    <textarea
                      required
                      rows={7}
                      maxLength={10000}
                      value={emailMessage}
                      onChange={(e) => setEmailMessage(e.target.value)}
                      placeholder="Write your personal message to the student..."
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-800 focus:border-[#0ea5e9] outline-none leading-relaxed resize-y"
                    />
                    <p className="text-xs text-slate-400 mt-1.5">
                      Greeting (&ldquo;Hi {emailModalApp.name || 'there'},&rdquo;) and ADC Chandigarh University sign-off are added automatically.
                    </p>
                  </div>
                </form>
              </div>

              <div className="bg-slate-50 border-t border-slate-200 p-5 flex justify-end gap-3 shrink-0">
                <button
                  type="button"
                  onClick={closePersonalEmailModal}
                  disabled={isSendingEmail}
                  className="px-5 py-2.5 font-semibold text-slate-600 hover:bg-slate-200 rounded-xl transition-all disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  form="personal-email-form"
                  disabled={isSendingEmail}
                  className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#0ea5e9] text-white font-semibold rounded-xl hover:bg-[#0284c7] transition-all shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Send size={16} />
                  {isSendingEmail ? 'Sending...' : 'Send Email'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Admin;
