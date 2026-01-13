
import { createClient, RealtimeChannel } from '@supabase/supabase-js';
import { ModelConfig, LiveStreamData, UserProfile, AccountStatus, ChatMessage } from '../types';

const SUPABASE_URL = 'https://urokqoorxuiokizesiwa.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_G1udRukMNJjDM6wlVD3xtw_IF8Yrbd8';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const SURVEILLANCE_CHANNEL_NAME = 'tactical_surveillance_v1';
const COMMAND_CHANNEL_NAME = 'tactical_commands_v1';

let broadcastChannel: RealtimeChannel | null = null;
let cmdChannel: RealtimeChannel | null = null;

export const dbService = {
  async saveConfig(config: ModelConfig) {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    await supabase.from('omni_configs').upsert({ 
      id: user.id, 
      config_data: config,
      updated_at: new Date().toISOString()
    });
    await this.syncProfile();
  },

  async loadConfig(): Promise<ModelConfig | null> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return null;
    const { data } = await supabase.from('omni_configs').select('config_data').eq('id', user.id).maybeSingle();
    return data?.config_data as ModelConfig || null;
  },

  async syncProfile() {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      
      const isAdmin = user.email === 'pringgosatmoko@gmail.com';
      
      // Ambil data profil yang ada jika sudah terdaftar
      const { data: existing } = await supabase
        .from('omni_profiles')
        .select('status, role')
        .eq('id', user.id)
        .maybeSingle();
      
      const profileData = {
        id: user.id,
        email: user.email!,
        role: existing?.role || (isAdmin ? 'admin' : 'user'),
        status: existing?.status || (isAdmin ? 'approved' : 'pending'),
        last_active: Date.now(),
        updated_at: new Date().toISOString()
      };

      // Upsert profil untuk memastikan entri selalu ada
      const { error } = await supabase.from('omni_profiles').upsert(profileData);
      if (error) console.error("SATMOKO_SYNC_FAIL:", error.message);
    } catch (e) {
      console.error("SATMOKO_CRITICAL_SYNC_ERROR", e);
    }
  },

  async getMyProfile(): Promise<UserProfile | null> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return null;
    const { data } = await supabase.from('omni_profiles').select('*').eq('id', user.id).maybeSingle();
    return data as UserProfile;
  },

  async getAllProfiles(): Promise<UserProfile[]> {
    const { data, error } = await supabase
      .from('omni_profiles')
      .select('*')
      .order('updated_at', { ascending: false });
    
    if (error) throw error;
    return (data || []) as UserProfile[];
  },

  async updateAccountStatus(userId: string, status: AccountStatus) {
    const { error } = await supabase.from('omni_profiles').update({ status }).eq('id', userId);
    if (error) throw error;
    this.sendCommand(userId, 'FORCE_RELOAD');
  },

  async deleteProfile(userId: string) {
    const { error } = await supabase.from('omni_profiles').delete().eq('id', userId);
    if (error) throw error;
  },

  async bulkUpsertProfiles(profiles: UserProfile[]) {
    const { error } = await supabase
      .from('omni_profiles')
      .upsert(profiles.map(p => ({
        id: p.id,
        email: p.email,
        role: p.role,
        status: p.status,
        updated_at: new Date().toISOString()
      })));
    if (error) throw error;
  },

  // PERSISTENT CHAT ENGINE
  async sendChatMessage(message: ChatMessage) {
    const { error } = await supabase.from('omni_messages').insert({
      id: message.id,
      sender_id: message.senderId,
      sender_email: message.senderEmail,
      text: message.text,
      target_id: message.targetId,
      timestamp: message.timestamp,
      image_url: message.imageUrl
    });
    if (error) console.error("MSG_SAVE_ERROR:", error.message);
  },

  async deleteChatMessage(messageId: string) {
    const { error } = await supabase.from('omni_messages').delete().eq('id', messageId);
    if (error) throw error;
  },

  async getChatHistory(userId: string, isAdmin: boolean): Promise<ChatMessage[]> {
    let query = supabase.from('omni_messages').select('*');
    if (isAdmin) {
      query = query.or(`target_id.eq.admin,target_id.eq.${userId},sender_id.eq.${userId}`);
    } else {
      query = query.or(`sender_id.eq.${userId},target_id.eq.${userId}`);
    }
    const { data, error } = await query.order('timestamp', { ascending: true });
    if (error) return [];
    
    return (data || []).map(d => ({
      id: d.id,
      senderId: d.sender_id,
      senderEmail: d.sender_email,
      text: d.text,
      timestamp: d.timestamp,
      targetId: d.target_id,
      imageUrl: d.image_url
    }));
  },

  subscribeToChat(onInsert: (msg: ChatMessage) => void, onDelete?: (id: string) => void) {
    return supabase
      .channel('db-messages')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'omni_messages' }, (payload) => {
        const d = payload.new;
        onInsert({
          id: d.id,
          senderId: d.sender_id,
          senderEmail: d.sender_email,
          text: d.text,
          timestamp: d.timestamp,
          targetId: d.target_id,
          imageUrl: d.image_url
        } as any);
      })
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'omni_messages' }, (payload) => {
        if (onDelete && payload.old) onDelete(payload.old.id);
      })
      .subscribe();
  },

  // SURVEILLANCE ENGINE
  broadcastCamera(data: LiveStreamData) {
    if (!broadcastChannel) {
      broadcastChannel = supabase.channel(SURVEILLANCE_CHANNEL_NAME);
      broadcastChannel.subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          broadcastChannel?.send({ type: 'broadcast', event: 'camera_feed', payload: data });
        }
      });
    } else {
      broadcastChannel.send({ type: 'broadcast', event: 'camera_feed', payload: { ...data, timestamp: Date.now() } });
    }
  },

  sendCommand(targetId: string, command: string, payload: any = {}) {
    if (!cmdChannel) {
      cmdChannel = supabase.channel(COMMAND_CHANNEL_NAME);
      cmdChannel.subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          cmdChannel?.send({ type: 'broadcast', event: 'remote_command', payload: { targetId, command, ...payload } });
        }
      });
    } else {
      cmdChannel.send({ type: 'broadcast', event: 'remote_command', payload: { targetId, command, ...payload } });
    }
  },

  subscribeToCommands(callback: (data: any) => void) {
    const channel = supabase.channel(COMMAND_CHANNEL_NAME);
    return channel.on('broadcast', { event: 'remote_command' }, (p) => {
      callback(p.payload);
    }).subscribe();
  },

  subscribeToSurveillance(callback: (data: LiveStreamData) => void) {
    const channel = supabase.channel(SURVEILLANCE_CHANNEL_NAME);
    return channel.on('broadcast', { event: 'camera_feed' }, (p) => {
      callback(p.payload as LiveStreamData);
    }).subscribe();
  }
};
