import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  chatImageUrl,
  getChatSession,
  sendChatImage,
  sendChatMessage,
  startChat,
} from '../api/chat';
import { COLORS } from '../theme';
import { styles } from '../styles';
import { PrimaryButton } from './ui';

const assistantIconSource = require('../../assets/chatbot/chatbot-icon.png');

function AssistantIcon({ size = 24 }) {
  return (
    <Image
      source={assistantIconSource}
      style={{ width: size * 1.4, height: size }}
      resizeMode="contain"
    />
  );
}

function senderLabel(name) {
  const value = String(name || '').trim();
  if (!value || value.toLowerCase() === 'system administrator') {
    return 'Aurelia Hotel';
  }
  return value;
}

function formatTime(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

function ChatWidget() {
  const insets = useSafeAreaInsets();
  const [visible, setVisible] = useState(false);
  const [name, setName] = useState('');
  const [starting, setStarting] = useState(false);
  const [session, setSession] = useState(null);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [pendingImage, setPendingImage] = useState(null);
  const [previewImageUrl, setPreviewImageUrl] = useState('');
  const [error, setError] = useState('');
  const threadRef = useRef(null);
  const token = session?.accessToken;

  useEffect(() => {
    if (!visible || !token) return undefined;
    let active = true;
    async function refresh() {
      try {
        const data = await getChatSession(token);
        if (active && data) {
          setSession((current) => ({
            ...data,
            accessToken: data.accessToken || current?.accessToken || token,
          }));
        }
      } catch {
        // Keep the current thread visible while polling fails.
      }
    }
    refresh();
    const timer = setInterval(refresh, 3500);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [visible, token]);

  useEffect(() => {
    if (!threadRef.current) return undefined;
    const timer = setTimeout(() => {
      threadRef.current?.scrollToEnd?.({ animated: true });
    }, 80);
    return () => clearTimeout(timer);
  }, [session?.messages?.length]);

  async function handleStart() {
    if (starting) return;
    const customerName = name.trim();
    if (!customerName) {
      setError('Please enter your name to start chatting.');
      return;
    }
    setError('');
    setStarting(true);
    try {
      const data = await startChat(customerName);
      if (!data?.accessToken) {
        throw new Error('Could not start the conversation.');
      }
      setSession(data);
    } catch (requestError) {
      setError(requestError.message || 'Unable to start the chat right now.');
    } finally {
      setStarting(false);
    }
  }

  async function handleSend() {
    if (sending || !session?.accessToken) return;
    const body = draft.trim();
    if (!body && !pendingImage) return;
    setError('');
    setSending(true);
    try {
      if (body) {
        const message = await sendChatMessage(session.accessToken, body);
        setSession((current) => (
          current
            ? { ...current, messages: [...(current.messages || []), message] }
            : current
        ));
        setDraft('');
      }
      if (pendingImage) {
        const message = await sendChatImage(session.accessToken, pendingImage);
        setSession((current) => (
          current
            ? { ...current, messages: [...(current.messages || []), message] }
            : current
        ));
        setPendingImage(null);
      }
    } catch (requestError) {
      setError(requestError.message || 'Unable to send your message.');
    } finally {
      setSending(false);
    }
  }

  async function handlePickImage() {
    if (sending || !session?.accessToken) return;
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setError('Please allow photo access so you can send images.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.6,
        base64: true,
        preferredAssetRepresentationMode:
          ImagePicker.UIImagePickerPreferredAssetRepresentationMode?.Compatible,
      });
      if (result.canceled || !result.assets?.length) return;
      setError('');
      setPendingImage(result.assets[0]);
    } catch (requestError) {
      setError(requestError.message || 'Unable to select the image.');
    }
  }

  function openChat() {
    setError('');
    setVisible(true);
  }

  function closeChat() {
    setError('');
    setPendingImage(null);
    setPreviewImageUrl('');
    setVisible(false);
  }

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Contact us"
        onPress={openChat}
        style={({ pressed }) => [styles.chatLauncher, pressed && styles.chatLauncherPressed]}
      >
        <View style={styles.chatLauncherIcon}>
          <AssistantIcon size={25} />
          <View style={styles.chatLauncherOnlineDot} />
        </View>
        <View style={styles.chatLauncherCopy}>
          <Text style={styles.chatLauncherTitle}>Contact us</Text>
          <Text style={styles.chatLauncherSubtitle}>Hi there! We're online and happy to help.</Text>
        </View>
        <View style={styles.chatLauncherCta}>
          <Ionicons name="arrow-forward" size={16} color={COLORS.white} />
        </View>
      </Pressable>

      <Modal
        visible={visible}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={closeChat}
      >
        <View style={[styles.chatModalRoot, { paddingTop: insets.top }]}>
          <KeyboardAvoidingView
            style={styles.chatModalRoot}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <View style={styles.chatHeader}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close chat"
                onPress={closeChat}
                style={styles.chatHeaderButton}
              >
                <Ionicons name="chevron-down" size={24} color={COLORS.text} />
              </Pressable>
              <View style={styles.chatHeaderTitleWrap}>
                <Text style={styles.chatHeaderTitle}>Contact us</Text>
                <Text style={styles.chatHeaderSubtitle}>Aurelia Hotel</Text>
              </View>
              <View style={styles.chatHeaderButton} />
            </View>

            {!session ? (
              <ScrollView
                contentContainerStyle={styles.chatGate}
                keyboardShouldPersistTaps="handled"
              >
                <View style={styles.chatGateIcon}>
                  <AssistantIcon size={38} />
                </View>
                <Text style={styles.chatGateTitle}>Start a conversation</Text>
                <Text style={styles.chatGateText}>
                  Tell us your name and our hotel team will be happy to help.
                </Text>
                <TextInput
                  style={styles.chatNameInput}
                  value={name}
                  onChangeText={(value) => {
                    setName(value);
                    if (error) setError('');
                  }}
                  placeholder="Your name"
                  placeholderTextColor="#A69D94"
                  autoCapitalize="words"
                  returnKeyType="done"
                  maxLength={160}
                  onSubmitEditing={handleStart}
                />
                {error ? <Text style={styles.chatError}>{error}</Text> : null}
                <PrimaryButton
                  label={starting ? 'Starting…' : 'Start chat'}
                  onPress={handleStart}
                  disabled={starting}
                  style={styles.chatStartButton}
                />
              </ScrollView>
            ) : (
              <>
                <ScrollView
                  ref={threadRef}
                  style={styles.chatThread}
                  contentContainerStyle={styles.chatThreadContent}
                  keyboardShouldPersistTaps="handled"
                >
                  {session.messages?.length ? (
                    session.messages.map((message) => {
                      const mine = message.sender === 'CUSTOMER';
                      return (
                        <View
                          key={message.id}
                          style={[
                            styles.chatMessageRow,
                            mine ? styles.chatMessageRowMine : styles.chatMessageRowTheirs,
                          ]}
                        >
                          {!mine ? (
                            <View style={styles.chatStaffBadge}>
                              <AssistantIcon size={15} />
                            </View>
                          ) : null}
                          <View
                            style={[
                              styles.chatBubble,
                              mine ? styles.chatBubbleMine : styles.chatBubbleTheirs,
                            ]}
                          >
                            {!mine ? (
                              <Text style={styles.chatSender}>
                                {senderLabel(message.senderName)}
                              </Text>
                            ) : null}
                            {message.imageUrl ? (
                              <Pressable
                                accessibilityRole="button"
                                accessibilityLabel="View image enlarged"
                                onPress={() => setPreviewImageUrl(chatImageUrl(message.imageUrl))}
                              >
                                <Image
                                  source={{ uri: chatImageUrl(message.imageUrl) }}
                                  style={styles.chatImage}
                                  resizeMode="cover"
                                />
                              </Pressable>
                            ) : null}
                            {message.body ? (
                              <Text style={[styles.chatBubbleText, mine && styles.chatBubbleTextMine]}>
                                {message.body}
                              </Text>
                            ) : null}
                            <Text style={[styles.chatTime, mine && styles.chatTimeMine]}>
                              {formatTime(message.createdAt)}
                            </Text>
                          </View>
                        </View>
                      );
                    })
                  ) : (
                    <View style={styles.chatWelcome}>
                      <AssistantIcon size={30} />
                      <Text style={styles.chatWelcomeTitle}>
                        Hi {session.customerName}, welcome to Aurelia Hotel!
                      </Text>
                      <Text style={styles.chatWelcomeText}>
                        Send us a message and the hotel team will reply shortly.
                      </Text>
                    </View>
                  )}
                </ScrollView>

                {error ? <Text style={styles.chatErrorInline}>{error}</Text> : null}

                <View
                  style={[
                    styles.chatComposerWrap,
                    { paddingBottom: Math.max(insets.bottom, 12) },
                  ]}
                >
                  {pendingImage ? (
                    <View style={styles.chatPendingRow}>
                      <Image source={{ uri: pendingImage.uri }} style={styles.chatPendingImage} />
                      <View style={styles.chatPendingCopy}>
                        <Text style={styles.chatPendingTitle}>Image ready to send</Text>
                        <Text style={styles.chatPendingHint}>Press Send to upload it.</Text>
                      </View>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Remove image"
                        onPress={() => setPendingImage(null)}
                        style={styles.chatPendingRemove}
                      >
                        <Ionicons name="close" size={18} color={COLORS.primaryDark} />
                      </Pressable>
                    </View>
                  ) : null}
                  <View style={styles.chatComposer}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Send image"
                      onPress={handlePickImage}
                      disabled={sending}
                      style={[
                        styles.chatAttachButton,
                        sending && styles.chatSendButtonDisabled,
                      ]}
                    >
                      <Ionicons name="image-outline" size={23} color={COLORS.primaryDark} />
                    </Pressable>
                    <TextInput
                      style={styles.chatInput}
                      value={draft}
                      onChangeText={(value) => {
                        setDraft(value);
                        if (error) setError('');
                      }}
                      placeholder="Type a message..."
                      placeholderTextColor="#A69D94"
                      multiline
                      maxLength={2000}
                      editable={!sending}
                    />
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Send message"
                      onPress={handleSend}
                      disabled={sending || (!draft.trim() && !pendingImage)}
                      style={[
                        styles.chatSendButton,
                        (sending || (!draft.trim() && !pendingImage)) && styles.chatSendButtonDisabled,
                      ]}
                    >
                      {sending ? (
                        <ActivityIndicator size="small" color={COLORS.white} />
                      ) : (
                        <Ionicons name="send" size={18} color={COLORS.white} />
                      )}
                    </Pressable>
                  </View>
                </View>
              </>
            )}
          </KeyboardAvoidingView>
        </View>
      </Modal>

      {previewImageUrl ? (
        <Modal
          visible
          transparent
          animationType="fade"
          onRequestClose={() => setPreviewImageUrl('')}
        >
          <View style={styles.chatLightbox}>
            <Pressable
              style={styles.chatLightboxBackdrop}
              onPress={() => setPreviewImageUrl('')}
            />
            <Image
              source={{ uri: previewImageUrl }}
              style={styles.chatLightboxImage}
              resizeMode="contain"
              pointerEvents="none"
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close image preview"
              onPress={() => setPreviewImageUrl('')}
              style={[styles.chatLightboxClose, { top: insets.top + 12 }]}
            >
              <Ionicons name="close" size={24} color={COLORS.white} />
            </Pressable>
          </View>
        </Modal>
      ) : null}
    </>
  );
}

export default ChatWidget;
