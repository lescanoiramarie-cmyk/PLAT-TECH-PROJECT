'use client';

import { Suspense, useState, useEffect, useCallback, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabase/client';
import {
    MessageSquare, Search, AlertCircle, Lock, RefreshCw,
    ArrowLeft, Check, CheckCheck, Users, LifeBuoy, Send, Loader2
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { SUPPORT_NAME, useMarkAsRead, useStartConversation } from '@/hooks/useMessages';
import { useMessageMember } from '@/hooks/useMessageMembers';
import { useTableChanges } from '@/hooks/useTableChanges';
import { formatDistanceToNow } from 'date-fns';

interface AdminConversation {
    id: string;
    pet_listing_id: string | null;
    participant_ids: string[];
    last_message: string | null;
    last_message_at: string | null;
    created_at: string | null;
    is_support: boolean;
    // Enriched
    participant_names: Record<string, string>;
    pet_name?: string;
    message_count: number;
    unread_count: number;
}

interface AdminMessage {
    id: string;
    content: string;
    created_at: string;
    sender_name: string;
    sender_id: string;
    conversation_id: string;
    read_by: string[] | null;
}

export default function AdminMessagesPage() {
    return <Suspense fallback={null}><AdminMessages /></Suspense>;
}

function AdminMessages() {
    const { user, profile } = useAuth();
    const userId = user?.id;
    const searchParams = useSearchParams();
    const requestedId = searchParams.get('conversation');
    // Write to one member, for example from an adoption application
    const recipientId = searchParams.get('to') ?? '';
    const startConversation = useStartConversation();
    const [createdId, setCreatedId] = useState<string | null>(null);
    const markAsRead = useMarkAsRead();
    const [onlySupport, setOnlySupport] = useState(false);
    const [reply, setReply] = useState('');
    const [sending, setSending] = useState(false);
    const [replyError, setReplyError] = useState('');
    const [conversations, setConversations] = useState<AdminConversation[]>([]);
    const [selectedConvo, setSelectedConvo] = useState<AdminConversation | null>(null);
    const [messages, setMessages] = useState<AdminMessage[]>([]);
    const [loading, setLoading] = useState(true);
    const [messagesLoading, setMessagesLoading] = useState(false);
    const [search, setSearch] = useState('');
    const [showMobileThread, setShowMobileThread] = useState(false);
    const bottomRef = useRef<HTMLDivElement>(null);

    // Members' messages to the admins, and the admin's own chats. Private chats
    // between members are not loaded, and the database refuses them as well.
    const loadConversations = useCallback(async () => {
        if (!userId) return;
        try {
            const { data: convos, error } = await supabase
                .from('conversations')
                .select('*')
                .eq('is_group_chat', false)
                .or(`is_support.eq.true,participant_ids.cs.{${userId}}`)
                .order('last_message_at', { ascending: false });

            if (error) throw error;
            if (!convos || convos.length === 0) {
                setConversations([]);
                setLoading(false);
                return;
            }

            // Collect all unique participant IDs
            const allIds = [...new Set(convos.flatMap(c => c.participant_ids || []))];
            const petIds = [...new Set(convos.map(c => c.pet_listing_id).filter(Boolean))];

            // Fetch profiles for participants
            const { data: profiles } = await supabase
                .from('profiles')
                .select('id, username, display_name')
                .in('id', allIds);

            const profileMap: Record<string, string> = {};
            (profiles || []).forEach(p => {
                profileMap[p.id] = p.display_name || p.username || p.id.slice(0, 8);
            });

            // Fetch pet names
            const petNameMap: Record<string, string> = {};
            if (petIds.length > 0) {
                const { data: pets } = await supabase
                    .from('pet_listings')
                    .select('id, pet_name')
                    .in('id', petIds as string[]);
                (pets || []).forEach(p => {
                    petNameMap[p.id] = p.pet_name;
                });
            }

            // Fetch message counts per conversation
            const convoIds = convos.map(c => c.id);
            const { data: msgCounts } = await supabase
                .from('messages')
                .select('conversation_id, sender_id, read_by')
                .in('conversation_id', convoIds);

            const supportIds = new Map(convos.filter(c => c.is_support).map(c => [c.id, c.participant_ids]));
            const countMap: Record<string, number> = {};
            const unreadMap: Record<string, number> = {};
            (msgCounts || []).forEach(m => {
                countMap[m.conversation_id] = (countMap[m.conversation_id] || 0) + 1;
                const readBy = (m.read_by as unknown as string[]) || [];
                const fromMember = supportIds.get(m.conversation_id)?.includes(m.sender_id) ?? m.sender_id !== userId;
                if (fromMember && m.sender_id !== userId && !readBy.includes(userId)) {
                    unreadMap[m.conversation_id] = (unreadMap[m.conversation_id] || 0) + 1;
                }
            });

            const enriched: AdminConversation[] = convos.map(c => ({
                ...c,
                participant_names: Object.fromEntries(
                    (c.participant_ids || []).map((id: string) => [id, profileMap[id] || id.slice(0, 8)])
                ),
                pet_name: c.pet_listing_id ? petNameMap[c.pet_listing_id] : undefined,
                message_count: countMap[c.id] || 0,
                unread_count: unreadMap[c.id] || 0,
            }));

            setConversations(enriched);
        } catch (err) {
            console.error('Failed to load conversations:', err);
        } finally {
            setLoading(false);
        }
    }, [userId]);

    // Load messages for a conversation
    const loadMessages = useCallback(async (convoId: string, quiet = false) => {
        if (!quiet) setMessagesLoading(true);
        try {
            const { data, error } = await supabase
                .from('messages')
                .select('*')
                .eq('conversation_id', convoId)
                .order('created_at', { ascending: true });

            if (error) throw error;
            setMessages((data || []).map(m => ({
                ...m,
                read_by: (m.read_by as unknown as string[]) || null,
            })));
            setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
        } catch (err) {
            console.error('Failed to load messages:', err);
        } finally {
            setMessagesLoading(false);
        }
    }, []);

    const markOwnAsRead = useCallback(async (convo: AdminConversation) => {
        await markAsRead(convo.id);
        setConversations(prev => prev.map(c => c.id === convo.id ? { ...c, unread_count: 0 } : c));
    }, [markAsRead]);

    const handleSelectConvo = useCallback((convo: AdminConversation) => {
        setSelectedConvo(convo);
        setReply('');
        setReplyError('');
        loadMessages(convo.id);
        setShowMobileThread(true);
        void markOwnAsRead(convo);
    }, [loadMessages, markOwnAsRead]);

    // Open the conversation named in the link of a notification
    const openedRequest = useRef<string | null>(null);
    useEffect(() => {
        if (!requestedId || openedRequest.current === requestedId) return;
        const convo = conversations.find(c => c.id === requestedId);
        if (!convo) return;
        openedRequest.current = requestedId;
        handleSelectConvo(convo);
    }, [requestedId, conversations, handleSelectConvo]);

    // Open the existing chat with the member, or the one that was just started
    const openedRecipient = useRef<string | null>(null);
    useEffect(() => {
        const convo = createdId
            ? conversations.find(c => c.id === createdId)
            : recipientId && openedRecipient.current !== recipientId
                ? conversations.find(c => !c.is_support && c.participant_ids.includes(recipientId))
                : undefined;
        if (!convo) return;
        openedRecipient.current = recipientId;
        setCreatedId(null);
        handleSelectConvo(convo);
    }, [createdId, recipientId, conversations, handleSelectConvo]);

    // Nothing is created before the first message is sent
    const [dismissedRecipient, setDismissedRecipient] = useState<string | null>(null);
    const recipientQuery = useMessageMember(recipientId, !loading);
    const draftRecipient = !selectedConvo && recipientId && dismissedRecipient !== recipientId
        && !loading && !conversations.some(c => !c.is_support && c.participant_ids.includes(recipientId))
        ? recipientQuery.data ?? null : null;
    const draftName = draftRecipient?.display_name || draftRecipient?.username || 'this member';

    // Live updates
    useTableChanges('messages', () => {
        void loadConversations();
        if (selectedConvo) {
            void loadMessages(selectedConvo.id, true);
            void markOwnAsRead(selectedConvo);
        }
    }, { enabled: !!userId, scope: userId });

    const handleReply = async (event: React.FormEvent) => {
        event.preventDefault();
        const content = reply.trim();
        if (!content || !user || sending || (!selectedConvo && !draftRecipient)) return;

        setSending(true);
        setReplyError('');
        if (!selectedConvo) {
            try {
                const id = await startConversation.mutateAsync({ recipientId, initialMessage: content });
                setReply('');
                await loadConversations();
                setCreatedId(id);
            } catch (error) {
                console.error('Failed to start the conversation:', error);
                setReplyError('Your message could not be sent. Please try again.');
            }
            setSending(false);
            return;
        }
        const isParticipant = selectedConvo.participant_ids.includes(user.id);
        const { error } = await supabase.from('messages').insert({
            conversation_id: selectedConvo.id,
            sender_id: user.id,
            sender_name: isParticipant ? profile?.display_name || user.email : SUPPORT_NAME,
            content,
            message_type: 'text',
            participants: [],
            read_by: [user.id],
        });
        if (error) {
            console.error('Failed to send reply:', error);
            setReplyError('Your reply could not be sent. Please try again.');
        } else {
            setReply('');
            await supabase
                .from('conversations')
                .update({ last_message: content.substring(0, 100), last_message_at: new Date().toISOString() })
                .eq('id', selectedConvo.id);
            await Promise.all([loadMessages(selectedConvo.id, true), loadConversations()]);
        }
        setSending(false);
    };

    const handleBack = useCallback(() => {
        setShowMobileThread(false);
        setDismissedRecipient(recipientId);
    }, [recipientId]);
    const showThread = showMobileThread || !!draftRecipient;

    useEffect(() => {
        loadConversations();
    }, [loadConversations]);

    // Filter conversations
    const unreadTotal = conversations.reduce((sum, c) => sum + c.unread_count, 0);
    const filteredConvos = conversations.filter(c => {
        if (onlySupport && !c.is_support) return false;
        if (!search) return true;
        const q = search.toLowerCase();
        const names = Object.values(c.participant_names).join(' ').toLowerCase();
        return names.includes(q) || c.pet_name?.toLowerCase().includes(q) || c.last_message?.toLowerCase().includes(q);
    });

    // Check if message has been read by all other participants
    const isReadByAll = (msg: AdminMessage, convo: AdminConversation) => {
        if (!msg.read_by || msg.read_by.length === 0) return false;
        if (convo.is_support) return msg.read_by.some(id => id !== msg.sender_id);
        const others = convo.participant_ids.filter(id => id !== msg.sender_id);
        return others.every(id => msg.read_by!.includes(id));
    };

    return (
        <div className="-mt-2 -mb-4 lg:-mb-8">
            <div className="flex h-[calc(100dvh-8rem)] min-h-[24rem] bg-white rounded-[2rem] shadow-soft border border-gray-100 overflow-hidden">
                {/* ── Left: Conversation List ── */}
                <div className={`w-full lg:w-[360px] border-r border-gray-100 flex flex-col shrink-0 ${showThread ? 'hidden lg:flex' : 'flex'}`}>
                    {/* Header */}
                    <div className="p-4 border-b border-gray-100">
                        <div className="flex items-center justify-between mb-3">
                            <h1 className="text-xl font-heading font-bold text-playful-text flex items-center gap-2">
                                <MessageSquare className="w-5 h-5 text-playful-coral" />
                                Messages
                            </h1>
                            <button
                                onClick={() => { setLoading(true); void loadConversations(); }}
                                className="p-2 text-gray-500 hover:text-playful-coral hover:bg-playful-cream rounded-xl transition-colors"
                                title="Refresh"
                            >
                                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                            </button>
                        </div>
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                            <input
                                type="text"
                                placeholder="Search conversations..."
                                value={search}
                                onChange={e => setSearch(e.target.value)}
                                className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-playful-coral/30 focus:border-playful-coral"
                            />
                        </div>
                        <div className="mt-3 flex gap-2">
                            {[false, true].map(value => (
                                <button
                                    key={String(value)}
                                    type="button"
                                    aria-pressed={onlySupport === value}
                                    onClick={() => setOnlySupport(value)}
                                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${onlySupport === value ? 'bg-playful-teal text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
                                >
                                    {value ? 'From adopters' : 'All'}
                                </button>
                            ))}
                        </div>
                        <p className="text-xs text-gray-400 mt-2">
                            {unreadTotal > 0 && <strong className="text-playful-coral-text">{unreadTotal} unread · </strong>}
                            {conversations.length} conversations · {conversations.reduce((s, c) => s + c.message_count, 0)} messages
                        </p>
                        <p className="mt-2 flex items-center gap-1.5 text-xs text-gray-500">
                            <Lock aria-hidden="true" className="h-3 w-3 shrink-0" /> Private chats between members are not shown here.
                        </p>
                    </div>

                    {/* Conversation List */}
                    <div className="flex-1 overflow-y-auto">
                        {loading ? (
                            <div className="flex flex-col items-center justify-center py-16 text-gray-400">
                                <RefreshCw className="w-6 h-6 animate-spin mb-2" />
                                <span className="text-sm">Loading conversations...</span>
                            </div>
                        ) : filteredConvos.length === 0 ? (
                            <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
                                <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mb-4">
                                    <AlertCircle className="w-8 h-8 text-gray-300" />
                                </div>
                                <p className="text-gray-500 font-medium mb-1">No conversations found</p>
                                <p className="text-xs text-gray-400">
                                    {search ? `No results for "${search}"` : 'No messaging activity yet'}
                                </p>
                            </div>
                        ) : (
                            filteredConvos.map(convo => {
                                const isSelected = selectedConvo?.id === convo.id;
                                const participantNames = Object.values(convo.participant_names);
                                return (
                                    <button
                                        key={convo.id}
                                        onClick={() => handleSelectConvo(convo)}
                                        className={`w-full text-left p-4 border-b border-gray-50 hover:bg-playful-cream/50 transition-colors ${isSelected ? 'bg-playful-cream/70 border-l-4 border-l-playful-coral' : ''
                                            }`}
                                    >
                                        <div className="flex items-start gap-3">
                                            <div className="w-10 h-10 rounded-full bg-playful-teal text-white flex items-center justify-center font-bold text-sm shrink-0 shadow-sm">
                                                {convo.is_support ? <LifeBuoy className="w-4 h-4" /> : <Users className="w-4 h-4" />}
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center justify-between gap-2 mb-0.5">
                                                    <p className="font-bold text-sm text-gray-800 truncate">
                                                        {convo.is_support ? `${participantNames[0]} (to admins)` : participantNames.join(' ↔ ')}
                                                    </p>
                                                    <span className="text-[10px] text-gray-400 shrink-0">
                                                        {convo.last_message_at
                                                            ? formatDistanceToNow(new Date(convo.last_message_at), { addSuffix: true })
                                                            : ''}
                                                    </span>
                                                </div>
                                                {convo.pet_name && (
                                                    <p className="text-xs text-playful-coral font-medium truncate">
                                                        Re: {convo.pet_name}
                                                    </p>
                                                )}
                                                <p className="text-xs text-gray-500 truncate mt-0.5">
                                                    {convo.last_message || 'No messages yet'}
                                                </p>
                                                <span className="text-[10px] text-gray-400 mt-1 inline-block">
                                                    {convo.message_count} messages
                                                </span>
                                                {convo.unread_count > 0 && (
                                                    <span className="ml-2 inline-block rounded-full bg-playful-coral-text px-2 py-0.5 text-[10px] font-bold text-white">
                                                        {convo.unread_count} new
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    </button>
                                );
                            })
                        )}
                    </div>
                </div>

                {/* ── Right: Message Thread ── */}
                <div className={`min-w-0 flex-1 flex-col min-h-0 ${showThread ? 'flex' : 'hidden lg:flex'}`}>
                    {selectedConvo || draftRecipient ? (
                        <>
                            {/* Thread Header */}
                            <div className="border-b border-gray-100 px-4 py-3 flex items-center gap-3 bg-white">
                                <button
                                    onClick={handleBack}
                                    className="p-2 rounded-full hover:bg-playful-cream transition-colors lg:hidden"
                                >
                                    <ArrowLeft className="w-5 h-5 text-gray-600" />
                                </button>
                                <div className="w-10 h-10 rounded-full bg-playful-teal text-white flex items-center justify-center font-bold text-sm shrink-0 shadow-sm">
                                    <Users className="w-4 h-4" />
                                </div>
                                <div className="min-w-0 flex-1">
                                    <p className="font-bold text-gray-800 text-sm truncate">
                                        {selectedConvo ? `${Object.values(selectedConvo.participant_names).join(' ↔ ')}${selectedConvo.is_support ? ' (to admins)' : ''}` : draftName}
                                    </p>
                                    <div className="flex items-center gap-2">
                                        {selectedConvo?.pet_name && (
                                            <p className="text-xs text-playful-coral font-medium truncate">
                                                About: {selectedConvo.pet_name}
                                            </p>
                                        )}
                                        <span className="text-xs text-gray-400">
                                            {selectedConvo ? `· ${messages.length} msgs` : 'New message'}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            {/* Messages */}
                            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-gradient-to-b from-playful-cream/20 to-white">
                                {!selectedConvo ? (
                                    <p className="py-12 text-center text-sm text-gray-500">Write the first message to {draftName}.</p>
                                ) : messagesLoading ? (
                                    <div className="flex items-center justify-center py-12">
                                        <RefreshCw className="w-6 h-6 animate-spin text-gray-400" />
                                    </div>
                                ) : messages.length === 0 ? (
                                    <div className="text-center py-12">
                                        <p className="text-gray-400 text-sm">No messages in this conversation yet.</p>
                                    </div>
                                ) : (
                                    messages.map(msg => {
                                        const senderName = selectedConvo.participant_names[msg.sender_id] || msg.sender_name || 'Unknown';
                                        const readByAll = isReadByAll(msg, selectedConvo);
                                        const isMine = msg.sender_id === userId;
                                        return (
                                            <div key={msg.id} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                                                <div className={`max-w-[80%] rounded-2xl px-4 py-2.5 border shadow-sm ${isMine ? 'bg-playful-coral/10 border-playful-coral/20 rounded-br-md' : 'bg-white border-gray-100 rounded-bl-md'}`}>
                                                    <div className="flex items-center gap-2 mb-1">
                                                        <p className="text-xs font-bold text-playful-teal">{senderName}</p>
                                                        <span className="text-[10px] text-gray-400">
                                                            {formatDistanceToNow(new Date(msg.created_at), { addSuffix: true })}
                                                        </span>
                                                    </div>
                                                    <p className="text-sm text-gray-800 whitespace-pre-wrap break-words">{msg.content}</p>
                                                    <div className="flex items-center justify-end mt-1">
                                                        {readByAll ? (
                                                            <CheckCheck className="w-3 h-3 text-blue-500" />
                                                        ) : (
                                                            <Check className="w-3 h-3 text-gray-400" />
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })
                                )}
                                <div ref={bottomRef} />
                            </div>

                            {/* Reply */}
                            <form onSubmit={handleReply} className="border-t border-gray-100 bg-white px-4 py-3">
                                {replyError && <p role="alert" className="mb-2 text-sm text-red-600">{replyError}</p>}
                                {selectedConvo && !selectedConvo.participant_ids.includes(userId ?? '') && (
                                    <p className="mb-2 text-xs text-gray-500">You are answering as {SUPPORT_NAME}.</p>
                                )}
                                <div className="flex items-center gap-2">
                                    <label htmlFor="admin-reply" className="sr-only">Your reply</label>
                                    <input
                                        id="admin-reply"
                                        type="text"
                                        value={reply}
                                        onChange={e => setReply(e.target.value)}
                                        placeholder="Type a reply..."
                                        maxLength={5000}
                                        disabled={sending}
                                        autoComplete="off"
                                        className="min-h-11 min-w-0 flex-1 rounded-full border border-gray-200 bg-playful-cream/50 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-playful-coral/30 focus:border-playful-coral"
                                    />
                                    <button
                                        type="submit"
                                        aria-label="Send reply"
                                        disabled={!reply.trim() || sending}
                                        className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-playful-coral-text text-white transition-colors hover:bg-playful-coral-text/90 disabled:opacity-50"
                                    >
                                        {sending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />}
                                    </button>
                                </div>
                            </form>
                        </>
                    ) : (
                        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-playful-cream/30">
                            <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center shadow-soft mb-4">
                                <MessageSquare className="w-8 h-8 text-gray-300" />
                            </div>
                            <h3 className="font-heading font-bold text-xl text-gray-800 mb-2">
                                Select a conversation
                            </h3>
                            <p className="text-gray-500 text-sm max-w-xs">
                                Choose a conversation from the sidebar to read and answer messages
                            </p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
