import { useState, type PropsWithChildren } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, usePathname } from 'expo-router';
import { useAuth } from '../providers/AuthProvider';
import { resolveReaderSession } from '../services/learning/quick-reader';
import { colors } from './ui';
import { ContentViewport } from './ContentViewport';
import {
  BookOpenIcon,
  BrandLogo,
  GlyphIcon,
  HomeIcon,
  LayersIcon,
  LibraryIcon,
  NotesIcon,
  SettingsIcon,
  ShieldIcon,
} from './NavIcons';

type NavKey = 'home' | 'reader' | 'learning' | 'sheets' | 'source-library' | 'admin' | 'settings';

function activeNavKey(pathname: string): NavKey {
  if (pathname === '/' || pathname === '/index') return 'home';
  if (/^\/sessions\/[^/]+\/library/.test(pathname)) return 'reader';
  if (pathname.startsWith('/source-sheets')) return 'sheets';
  if (pathname.startsWith('/source-library')) return 'source-library';
  if (pathname.startsWith('/admin')) return 'admin';
  if (pathname.startsWith('/settings')) return 'settings';
  return 'learning';
}

function pageMeta(pathname: string): { title: string; subtitle?: string; showBack: boolean; isReader: boolean } {
  if (pathname === '/' || pathname === '/index') return { title: 'Dashboard', showBack: false, isReader: false };
  if (/^\/sessions\/[^/]+\/library/.test(pathname)) return { title: 'Beis Midrash', showBack: false, isReader: true };
  if (pathname === '/my-learning') return { title: 'My Learning', subtitle: 'Sessions & notes', showBack: false, isReader: false };
  if (pathname === '/source-sheets') return { title: 'Source Sheets', subtitle: 'Collected passages', showBack: false, isReader: false };
  if (pathname === '/source-library') return { title: 'Source Library', subtitle: 'Approve works & editions', showBack: false, isReader: false };
  if (pathname === '/admin') return { title: 'Global Policy', subtitle: 'Rules & stewardship', showBack: false, isReader: false };
  if (pathname === '/settings') return { title: 'Account Settings', showBack: false, isReader: false };
  if (pathname === '/sessions/new') return { title: 'New Session', showBack: true, isReader: false };
  if (/^\/sessions\/[^/]+\/sources/.test(pathname)) return { title: 'Source Policy Checks', showBack: true, isReader: false };
  if (pathname.startsWith('/sessions/')) return { title: 'Learning Session', showBack: true, isReader: false };
  if (pathname === '/notes/new') return { title: 'New Note', showBack: true, isReader: false };
  if (/^\/notes\/[^/]+\/edit/.test(pathname)) return { title: 'Edit Note', showBack: true, isReader: false };
  if (/^\/notes\/[^/]+\/history/.test(pathname)) return { title: 'Version History', showBack: true, isReader: false };
  if (pathname.startsWith('/notes/')) return { title: 'Learning Note', showBack: true, isReader: false };
  return { title: 'AI Chavrusah', showBack: false, isReader: false };
}

function initialsOf(name?: string | null) {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'AC';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function NavIcon({ navKey, color, size = 18, loading = false }: { navKey: NavKey; color: string; size?: number; loading?: boolean }) {
  if (navKey === 'reader' && loading) return <ActivityIndicator size="small" color={color} />;
  switch (navKey) {
    case 'home': return <HomeIcon color={color} size={size} />;
    case 'reader': return <BookOpenIcon color={color} size={size} />;
    case 'learning': return <NotesIcon color={color} size={size} />;
    case 'sheets': return <LayersIcon color={color} size={size} />;
    case 'source-library': return <LibraryIcon color={color} size={size} />;
    case 'admin': return <ShieldIcon color={color} size={size} />;
    case 'settings': return <SettingsIcon color={color} size={size} />;
  }
}

function SidebarItem({
  navKey,
  label,
  selected,
  collapsed,
  loading,
  onPress,
}: {
  navKey: NavKey;
  label: string;
  selected: boolean;
  collapsed: boolean;
  loading?: boolean;
  onPress: () => void;
}) {
  const iconColor = selected ? colors.white : colors.muted;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: collapsed ? 'center' : 'flex-start',
        gap: 11,
        height: 40,
        paddingHorizontal: collapsed ? 0 : 12,
        borderRadius: 10,
        backgroundColor: selected ? colors.ink : pressed ? colors.tint : 'transparent',
      })}
    >
      <View style={{ width: 20, alignItems: 'center', justifyContent: 'center' }}>
        <NavIcon navKey={navKey} color={iconColor} size={17} loading={loading} />
      </View>
      {!collapsed && (
        <Text
          numberOfLines={1}
          style={{
            flex: 1,
            fontSize: 13.5,
            fontWeight: selected ? '700' : '600',
            color: selected ? colors.white : colors.ink,
          }}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}

function SidebarSectionLabel({ title, collapsed }: { title: string; collapsed: boolean }) {
  if (collapsed) return <View style={{ height: 1, backgroundColor: colors.line, marginVertical: 6, marginHorizontal: 10 }} />;
  return (
    <Text
      style={{
        fontSize: 10.5,
        fontWeight: '700',
        letterSpacing: 1,
        color: colors.subtle,
        textTransform: 'uppercase',
        paddingHorizontal: 12,
        paddingTop: 14,
        paddingBottom: 5,
      }}
    >
      {title}
    </Text>
  );
}

function MobileTab({
  navKey,
  label,
  selected,
  loading,
  onPress,
}: {
  navKey: NavKey;
  label: string;
  selected: boolean;
  loading?: boolean;
  onPress: () => void;
}) {
  const tint = selected ? colors.ink : colors.muted;
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 3,
        paddingVertical: 6,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <View
        style={{
          paddingHorizontal: 12,
          paddingVertical: 4,
          borderRadius: 12,
          backgroundColor: selected ? colors.tintStrong : 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <NavIcon navKey={navKey} color={tint} size={18} loading={loading} />
      </View>
      <Text numberOfLines={1} style={{ fontSize: 11, fontWeight: selected ? '700' : '500', color: tint }}>
        {label}
      </Text>
    </Pressable>
  );
}

export function AppShell({ children }: PropsWithChildren) {
  const { session, profile, isAdmin, keepAdminScreen } = useAuth();
  const { width } = useWindowDimensions();
  const pathname = usePathname() || '/';
  const desktop = width >= 900;
  const active = activeNavKey(pathname);
  const meta = pageMeta(pathname);

  // Desktop sidebar remembers user toggle, and automatically slims to an icon rail inside the Reader
  // so Hebrew/English text and the Approved Library always have maximum room.
  const [sidebarPref, setSidebarPref] = useState<'expanded' | 'collapsed' | null>(null);
  const [openingReader, setOpeningReader] = useState(false);
  const [readerError, setReaderError] = useState<string | null>(null);
  const [adminSheetOpen, setAdminSheetOpen] = useState(false);

  const showAdmin = isAdmin || keepAdminScreen;
  const collapsed = sidebarPref ? sidebarPref === 'collapsed' : meta.isReader;
  const sidebarWidth = collapsed ? 68 : 238;
  const initials = initialsOf(profile?.display_name);
  const roleLabel = isAdmin ? 'Global Admin' : 'Learner';

  async function openReader() {
    if (!session || openingReader) return;
    setOpeningReader(true);
    setReaderError(null);
    try {
      const targetId = await resolveReaderSession(session.user.id, profile?.default_depth_mode ?? 'READING');
      router.push({ pathname: '/sessions/[id]/library', params: { id: targetId } });
    } catch {
      setReaderError('Could not open your reading workspace. Try opening a session from My Learning.');
    } finally {
      setOpeningReader(false);
    }
  }

  function go(key: NavKey) {
    setReaderError(null);
    setAdminSheetOpen(false);
    if (key === 'reader') { void openReader(); return; }
    if (key === 'home') router.navigate('/');
    else if (key === 'learning') router.navigate('/my-learning');
    else if (key === 'sheets') router.navigate('/source-sheets');
    else if (key === 'source-library') router.navigate('/source-library');
    else if (key === 'admin') router.navigate('/admin');
    else if (key === 'settings') router.navigate('/settings');
  }

  const pageContent = (
    <View style={{ flex: 1, minWidth: 0, minHeight: 0, backgroundColor: colors.paper }}>
      {/* Clean Top Bar (hidden on Reader screen so the Reader's compact 2-row toolbar owns the top) */}
      {!meta.isReader && (
        <View
          style={{
            height: desktop ? 54 : 52,
            backgroundColor: colors.white,
            borderBottomWidth: 1,
            borderColor: colors.line,
            paddingHorizontal: desktop ? 22 : 12,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 }}>
            {meta.showBack ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Go back"
                onPress={() => (router.canGoBack() ? router.back() : router.navigate('/'))}
                style={({ pressed }) => ({
                  width: 34,
                  height: 34,
                  borderRadius: 9,
                  borderWidth: 1,
                  borderColor: colors.line,
                  backgroundColor: pressed ? colors.tint : colors.paper,
                  alignItems: 'center',
                  justifyContent: 'center',
                })}
              >
                <GlyphIcon glyph="‹" color={colors.ink} size={20} />
              </Pressable>
            ) : !desktop ? (
              <BrandLogo size={28} />
            ) : (
              <View
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 9,
                  backgroundColor: colors.tint,
                  borderWidth: 1,
                  borderColor: colors.tintStrong,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <NavIcon navKey={active} color={colors.ink} size={16} loading={openingReader} />
              </View>
            )}
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text numberOfLines={1} style={{ fontSize: desktop ? 18 : 16, fontWeight: '700', color: colors.ink }}>
                {meta.title}
              </Text>
              {desktop && meta.subtitle ? (
                <Text numberOfLines={1} style={{ fontSize: 11.5, color: colors.muted }}>
                  {meta.subtitle}
                </Text>
              ) : null}
            </View>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            {desktop && active !== 'reader' && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Open Beis Midrash reader"
                disabled={openingReader}
                onPress={() => { void openReader(); }}
                style={({ pressed }) => ({
                  height: 34,
                  paddingHorizontal: 12,
                  borderRadius: 9,
                  backgroundColor: colors.ink,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  opacity: pressed || openingReader ? 0.78 : 1,
                })}
              >
                {openingReader ? (
                  <ActivityIndicator size="small" color={colors.white} />
                ) : (
                  <BookOpenIcon color={colors.white} size={14} />
                )}
                <Text style={{ fontSize: 12.5, fontWeight: '700', color: colors.white }}>Open Reader</Text>
              </Pressable>
            )}

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Account settings"
              onPress={() => go('settings')}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8,
                paddingVertical: 4,
                paddingLeft: 4,
                paddingRight: desktop ? 10 : 4,
                borderRadius: 999,
                borderWidth: 1,
                borderColor: colors.line,
                backgroundColor: pressed ? colors.tint : colors.white,
              })}
            >
              <View
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 14,
                  backgroundColor: colors.ink,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text style={{ color: colors.white, fontSize: 11, fontWeight: '700' }}>{initials}</Text>
              </View>
              {desktop && (
                <View>
                  <Text numberOfLines={1} style={{ fontSize: 12, fontWeight: '700', color: colors.ink, maxWidth: 140 }}>
                    {profile?.display_name ?? 'Account'}
                  </Text>
                  <Text style={{ fontSize: 10, color: isAdmin ? colors.accent : colors.muted, fontWeight: '600' }}>
                    {roleLabel}
                  </Text>
                </View>
              )}
            </Pressable>
          </View>
        </View>
      )}

      {readerError && (
        <Pressable
          accessibilityRole="button"
          onPress={() => setReaderError(null)}
          style={{ backgroundColor: '#FDF2F2', borderBottomWidth: 1, borderColor: '#F3C7C7', paddingHorizontal: 14, paddingVertical: 8 }}
        >
          <Text style={{ fontSize: 12.5, color: colors.error, fontWeight: '600' }}>{readerError}  ×</Text>
        </Pressable>
      )}

      {/* Active Screen Content */}
      <ContentViewport>{children}</ContentViewport>
    </View>
  );

  const desktopSidebar = (
          <View
            style={{
              width: sidebarWidth,
              backgroundColor: colors.white,
              borderRightWidth: 1,
              borderColor: colors.line,
              paddingHorizontal: collapsed ? 10 : 12,
              paddingVertical: 14,
              justifyContent: 'space-between',
            }}
          >
            <View style={{ flex: 1, minHeight: 0 }}>
              {/* Brand Row */}
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: collapsed ? 'center' : 'space-between',
                  paddingHorizontal: collapsed ? 0 : 4,
                  paddingBottom: 14,
                  borderBottomWidth: 1,
                  borderColor: colors.line,
                  marginBottom: 4,
                }}
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="AI Chavrusah home"
                  onPress={() => go('home')}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 }}
                >
                  <BrandLogo size={collapsed ? 34 : 36} />
                  {!collapsed && (
                    <View style={{ flexShrink: 1 }}>
                      <Text numberOfLines={1} style={{ fontSize: 15.5, fontWeight: '800', color: colors.ink, letterSpacing: -0.2 }}>
                        AI Chavrusah
                      </Text>
                      <Text numberOfLines={1} style={{ fontSize: 10.5, fontWeight: '600', color: colors.accent }}>
                        Approved Source Learning
                      </Text>
                    </View>
                  )}
                </Pressable>
                {!collapsed && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Collapse sidebar"
                    onPress={() => setSidebarPref('collapsed')}
                    style={({ pressed }) => ({
                      width: 26,
                      height: 26,
                      borderRadius: 7,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: pressed ? colors.tint : colors.paper,
                    })}
                  >
                    <GlyphIcon glyph="‹" color={colors.muted} size={16} />
                  </Pressable>
                )}
              </View>

              {collapsed && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Expand sidebar"
                  onPress={() => setSidebarPref('expanded')}
                  style={({ pressed }) => ({
                    alignSelf: 'center',
                    marginTop: 6,
                    marginBottom: 4,
                    width: 32,
                    height: 24,
                    borderRadius: 6,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: pressed ? colors.tint : colors.paper,
                  })}
                >
                  <GlyphIcon glyph="›" color={colors.muted} size={15} />
                </Pressable>
              )}

              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 2, paddingBottom: 12 }}>
                <SidebarSectionLabel title="Learning" collapsed={collapsed} />
                <SidebarItem navKey="home" label="Dashboard" selected={active === 'home'} collapsed={collapsed} onPress={() => go('home')} />
                <SidebarItem navKey="reader" label="Beis Midrash" selected={active === 'reader'} collapsed={collapsed} loading={openingReader} onPress={() => go('reader')} />
                <SidebarItem navKey="learning" label="My Learning" selected={active === 'learning'} collapsed={collapsed} onPress={() => go('learning')} />
                <SidebarItem navKey="sheets" label="Source Sheets" selected={active === 'sheets'} collapsed={collapsed} onPress={() => go('sheets')} />

                {showAdmin && (
                  <>
                    <SidebarSectionLabel title="Management" collapsed={collapsed} />
                    <SidebarItem navKey="source-library" label="Source Library" selected={active === 'source-library'} collapsed={collapsed} onPress={() => go('source-library')} />
                    <SidebarItem navKey="admin" label="Global Policy" selected={active === 'admin'} collapsed={collapsed} onPress={() => go('admin')} />
                  </>
                )}

                <SidebarSectionLabel title="Account" collapsed={collapsed} />
                <SidebarItem navKey="settings" label="Settings" selected={active === 'settings'} collapsed={collapsed} onPress={() => go('settings')} />
              </ScrollView>
            </View>

            {/* Bottom Profile Card */}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open account settings"
              onPress={() => go('settings')}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: collapsed ? 'center' : 'flex-start',
                gap: 10,
                padding: collapsed ? 6 : 9,
                borderRadius: 11,
                borderWidth: 1,
                borderColor: colors.line,
                backgroundColor: pressed ? colors.tint : colors.sidebar,
              })}
            >
              <View
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 16,
                  backgroundColor: colors.ink,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text style={{ color: colors.white, fontSize: 12, fontWeight: '700' }}>{initials}</Text>
              </View>
              {!collapsed && (
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text numberOfLines={1} style={{ fontSize: 12.5, fontWeight: '700', color: colors.ink }}>
                    {profile?.display_name ?? 'Account'}
                  </Text>
                  <Text numberOfLines={1} style={{ fontSize: 11, color: isAdmin ? colors.accent : colors.muted, fontWeight: '600' }}>
                    {roleLabel}
                  </Text>
                </View>
              )}
            </Pressable>
          </View>
  );

  // Mobile / Phone Layout: sleek top bar + bottom navigation bar
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.white }} edges={desktop?['top','left','right','bottom']:['top', 'left', 'right']}>
      <View style={{flex:1,flexDirection:'row',minHeight:0}}>{desktop&&desktopSidebar}{pageContent}</View>

      {!desktop&&<SafeAreaView edges={['bottom']} style={{ backgroundColor: colors.white, borderTopWidth: 1, borderColor: colors.line }}>
        <View style={{ flexDirection: 'row', height: 58, paddingHorizontal: 4 }}>
          <MobileTab navKey="home" label="Home" selected={active === 'home'} onPress={() => go('home')} />
          <MobileTab navKey="reader" label="Learn" selected={active === 'reader'} loading={openingReader} onPress={() => go('reader')} />
          <MobileTab navKey="learning" label="Notes" selected={active === 'learning'} onPress={() => go('learning')} />
          <MobileTab navKey="sheets" label="Sheets" selected={active === 'sheets'} onPress={() => go('sheets')} />
          {showAdmin && (
            <MobileTab
              navKey="source-library"
              label="Admin"
              selected={active === 'source-library' || active === 'admin'}
              onPress={() => setAdminSheetOpen(true)}
            />
          )}
        </View>
      </SafeAreaView>}

      {/* Mobile Admin Quick Picker Sheet */}
      {showAdmin && !desktop && (
        <Modal visible={adminSheetOpen} transparent animationType="fade" onRequestClose={() => setAdminSheetOpen(false)}>
          <Pressable
            accessibilityLabel="Close admin menu"
            onPress={() => setAdminSheetOpen(false)}
            style={{ flex: 1, backgroundColor: '#0F172A66', justifyContent: 'flex-end' }}
          >
            <Pressable
              onPress={e => e.stopPropagation()}
              style={{
                backgroundColor: colors.white,
                borderTopLeftRadius: 20,
                borderTopRightRadius: 20,
                padding: 20,
                gap: 12,
                borderTopWidth: 1,
                borderColor: colors.line,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                <Text style={{ fontSize: 17, fontWeight: '700', color: colors.ink }}>Admin Management</Text>
                <Pressable accessibilityRole="button" onPress={() => setAdminSheetOpen(false)} style={{ padding: 6 }}>
                  <Text style={{ fontSize: 18, color: colors.muted }}>×</Text>
                </Pressable>
              </View>

              <Pressable
                accessibilityRole="button"
                onPress={() => go('source-library')}
                style={({ pressed }) => ({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  padding: 14,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: active === 'source-library' ? colors.ink : colors.line,
                  backgroundColor: active === 'source-library' ? colors.tintStrong : pressed ? colors.tint : colors.paper,
                })}
              >
                <LibraryIcon color={colors.ink} size={20} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 15, fontWeight: '700', color: colors.ink }}>Source Library</Text>
                  <Text style={{ fontSize: 12.5, color: colors.muted }}>Browse Sefaria & approve works and editions</Text>
                </View>
                <GlyphIcon glyph="›" color={colors.muted} size={18} />
              </Pressable>

              <Pressable
                accessibilityRole="button"
                onPress={() => go('admin')}
                style={({ pressed }) => ({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  padding: 14,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: active === 'admin' ? colors.ink : colors.line,
                  backgroundColor: active === 'admin' ? colors.tintStrong : pressed ? colors.tint : colors.paper,
                })}
              >
                <ShieldIcon color={colors.ink} size={20} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 15, fontWeight: '700', color: colors.ink }}>Global Policy</Text>
                  <Text style={{ fontSize: 12.5, color: colors.muted }}>Manage global exclusions & policy rules</Text>
                </View>
                <GlyphIcon glyph="›" color={colors.muted} size={18} />
              </Pressable>

              <View style={{ height: 8 }} />
            </Pressable>
          </Pressable>
        </Modal>
      )}
    </SafeAreaView>
  );
}
