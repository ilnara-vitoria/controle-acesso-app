import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  Building2,
  Check,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  DoorClosed,
  DoorOpen,
  Eye,
  EyeOff,
  FileText,
  History,
  Home,
  ListFilter,
  LockKeyhole,
  LogOut,
  Phone,
  Search,
  ShieldCheck,
  UserRound,
  Users,
  XCircle,
} from 'lucide-react-native';

import { statusAcesso } from './src/data/mockData';
import {
  authenticate,
  cancelAccessRecord,
  createAccessRecord,
  finishAccessRecord,
  isUsingMockApi,
  loadAccessRecords,
  loadReferenceData,
} from './src/services/accessService';

const statusMeta = {
  [statusAcesso.EM_ABERTO]: {
    label: 'Em aberto',
    color: '#B45309',
    background: '#FEF3C7',
  },
  [statusAcesso.FINALIZADO]: {
    label: 'Finalizado',
    color: '#047857',
    background: '#D1FAE5',
  },
  [statusAcesso.CANCELADO]: {
    label: 'Cancelado',
    color: '#B91C1C',
    background: '#FEE2E2',
  },
};

const emptyForm = {
  nome: '',
  documento: '',
  telefone: '',
  empresa: '',
  observacao: '',
  setorId: null,
  motivoId: null,
};

const navItems = [
  { key: 'registro', label: 'Entrada', icon: Home },
  { key: 'abertos', label: 'Saídas', icon: DoorClosed },
  { key: 'historico', label: 'Histórico', icon: History },
];

const statusFilters = [
  { id: 'TODOS', label: 'Todos' },
  { id: statusAcesso.EM_ABERTO, label: 'Em aberto' },
  { id: statusAcesso.FINALIZADO, label: 'Finalizados' },
  { id: statusAcesso.CANCELADO, label: 'Cancelados' },
];

export default function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [activeScreen, setActiveScreen] = useState('registro');
  const [setores, setSetores] = useState([]);
  const [motivosVisita, setMotivosVisita] = useState([]);
  const [registros, setRegistros] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [historySearch, setHistorySearch] = useState('');
  const [historyStatus, setHistoryStatus] = useState('TODOS');
  const [historySector, setHistorySector] = useState('TODOS');
  const [booting, setBooting] = useState(true);
  const [saving, setSaving] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;

    async function bootstrap() {
      try {
        const [references, accessRecords] = await Promise.all([
          loadReferenceData(),
          loadAccessRecords(),
        ]);

        if (!mounted) {
          return;
        }

        setSetores(references.setores);
        setMotivosVisita(references.motivosVisita);
        setRegistros(sortRecords(accessRecords));
        setForm((current) => ({
          ...current,
          setorId: references.setores[0]?.id ?? null,
          motivoId: references.motivosVisita[0]?.id ?? null,
        }));
      } catch (requestError) {
        setError(requestError.message);
      } finally {
        if (mounted) {
          setBooting(false);
        }
      }
    }

    bootstrap();

    return () => {
      mounted = false;
    };
  }, []);

  const openRecords = useMemo(
    () => registros.filter((registro) => registro.status === statusAcesso.EM_ABERTO),
    [registros],
  );

  const todayRecords = useMemo(() => {
    const today = new Date().toDateString();
    return registros.filter((registro) => new Date(registro.entrada).toDateString() === today);
  }, [registros]);

  const finishedToday = useMemo(
    () => todayRecords.filter((registro) => registro.status === statusAcesso.FINALIZADO),
    [todayRecords],
  );

  const filteredHistory = useMemo(() => {
    const term = normalize(historySearch);

    return registros.filter((registro) => {
      const matchesSearch =
        term.length === 0 ||
        normalize(registro.visitante.nome).includes(term) ||
        normalize(registro.visitante.documento).includes(term) ||
        normalize(registro.setorDestino.nome).includes(term);
      const matchesStatus = historyStatus === 'TODOS' || registro.status === historyStatus;
      const matchesSector =
        historySector === 'TODOS' || String(registro.setorDestino.id) === String(historySector);

      return matchesSearch && matchesStatus && matchesSector;
    });
  }, [historySearch, historySector, historyStatus, registros]);

  const selectedSetor = setores.find((setor) => setor.id === form.setorId);
  const selectedMotivo = motivosVisita.find((motivo) => motivo.id === form.motivoId);

  async function handleLogin(credentials) {
    setAuthLoading(true);
    setError('');

    try {
      const session = await authenticate(credentials);
      setCurrentUser(session.usuario);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleRegisterAccess() {
    if (!form.nome.trim() || !form.documento.trim() || !selectedSetor || !selectedMotivo) {
      Alert.alert('Registro incompleto', 'Informe visitante, documento, setor e motivo.');
      return;
    }

    setSaving(true);
    setError('');

    try {
      const created = await createAccessRecord(
        {
          visitante: {
            nome: form.nome.trim(),
            documento: form.documento.trim(),
            telefone: form.telefone.trim(),
            empresa: form.empresa.trim(),
          },
          setorDestino: selectedSetor,
          motivoVisita: selectedMotivo,
          observacao: form.observacao.trim(),
        },
        currentUser,
      );

      setRegistros((current) => sortRecords([created, ...current]));
      setForm({
        ...emptyForm,
        setorId: form.setorId,
        motivoId: form.motivoId,
      });
      setActiveScreen('abertos');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleFinishAccess(id) {
    setSaving(true);
    setError('');

    try {
      const update = await finishAccessRecord(id);
      setRegistros((current) =>
        sortRecords(
          current.map((registro) =>
            registro.id === id
              ? { ...registro, status: update.status, saida: update.saida }
              : registro,
          ),
        ),
      );
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleCancelAccess(id) {
    setSaving(true);
    setError('');

    try {
      const update = await cancelAccessRecord(id);
      setRegistros((current) =>
        sortRecords(
          current.map((registro) =>
            registro.id === id
              ? { ...registro, status: update.status, saida: update.saida }
              : registro,
          ),
        ),
      );
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  if (!currentUser) {
    return (
      <LoginScreen
        authLoading={authLoading}
        error={error}
        isMock={isUsingMockApi()}
        onLogin={handleLogin}
        passwordVisible={passwordVisible}
        setPasswordVisible={setPasswordVisible}
      />
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="light" />
      <View style={styles.appFrame}>
        <AppHeader currentUser={currentUser} isMock={isUsingMockApi()} onLogout={() => setCurrentUser(null)} />

        {error ? <ErrorBanner message={error} /> : null}

        <StatsStrip
          finishedToday={finishedToday.length}
          openCount={openRecords.length}
          todayCount={todayRecords.length}
        />

        <View style={styles.screenFrame}>
          {activeScreen === 'registro' ? (
            <RegisterScreen
              booting={booting}
              form={form}
              motivosVisita={motivosVisita}
              onChangeForm={(patch) => setForm((current) => ({ ...current, ...patch }))}
              onSubmit={handleRegisterAccess}
              openRecords={openRecords}
              saving={saving}
              setores={setores}
            />
          ) : null}

          {activeScreen === 'abertos' ? (
            <OpenAccessScreen
              onCancel={handleCancelAccess}
              onFinish={handleFinishAccess}
              records={openRecords}
              saving={saving}
            />
          ) : null}

          {activeScreen === 'historico' ? (
            <HistoryScreen
              filteredRecords={filteredHistory}
              historySearch={historySearch}
              historySector={historySector}
              historyStatus={historyStatus}
              setores={setores}
              setHistorySearch={setHistorySearch}
              setHistorySector={setHistorySector}
              setHistoryStatus={setHistoryStatus}
            />
          ) : null}
        </View>

        <BottomNav activeScreen={activeScreen} onChange={setActiveScreen} />
      </View>
    </SafeAreaView>
  );
}

function LoginScreen({
  authLoading,
  error,
  isMock,
  onLogin,
  passwordVisible,
  setPasswordVisible,
}) {
  const [email, setEmail] = useState('portaria@sreparacatu.mg.gov.br');
  const [senha, setSenha] = useState('123456');

  return (
    <SafeAreaView style={styles.loginSafeArea}>
      <StatusBar style="light" />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.loginKeyboard}
      >
        <ScrollView
          contentContainerStyle={styles.loginScroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.loginBrand}>
            <View style={styles.loginLogo}>
              <ShieldCheck color="#FFFFFF" size={40} strokeWidth={2.4} />
            </View>
            <Text style={styles.loginTitle}>Controle de Acesso</Text>
            <Text style={styles.loginSubtitle}>Superintendência de Ensino de Paracatu</Text>
          </View>

          <View style={styles.loginPanel}>
            <View style={styles.panelHeader}>
              <Text style={styles.panelTitle}>Acesso da portaria</Text>
              <Text style={styles.modeBadge}>{isMock ? 'Mock local' : 'API Spring'}</Text>
            </View>

            {error ? <ErrorBanner message={error} compact /> : null}

            <Field
              autoCapitalize="none"
              icon={UserRound}
              keyboardType="email-address"
              label="Usuário"
              onChangeText={setEmail}
              placeholder="email institucional"
              value={email}
            />

            <Field
              icon={LockKeyhole}
              label="Senha"
              onChangeText={setSenha}
              placeholder="senha"
              rightElement={
                <Pressable
                  accessibilityLabel={passwordVisible ? 'Ocultar senha' : 'Mostrar senha'}
                  hitSlop={8}
                  onPress={() => setPasswordVisible(!passwordVisible)}
                  style={styles.inputIconButton}
                >
                  {passwordVisible ? (
                    <EyeOff color="#64748B" size={20} strokeWidth={2.1} />
                  ) : (
                    <Eye color="#64748B" size={20} strokeWidth={2.1} />
                  )}
                </Pressable>
              }
              secureTextEntry={!passwordVisible}
              value={senha}
            />

            <ActionButton
              disabled={authLoading}
              icon={CheckCircle2}
              loading={authLoading}
              onPress={() => onLogin({ email, senha })}
              title="Entrar"
              variant="primary"
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function AppHeader({ currentUser, isMock, onLogout }) {
  return (
    <View style={styles.header}>
      <View style={styles.headerMain}>
        <View style={styles.headerLogo}>
          <ShieldCheck color="#FFFFFF" size={24} strokeWidth={2.3} />
        </View>
        <View style={styles.headerTextBlock}>
          <Text numberOfLines={1} style={styles.headerTitle}>
            Controle de Acesso
          </Text>
          <Text numberOfLines={1} style={styles.headerSubtitle}>
            SRE Paracatu
          </Text>
        </View>
      </View>

      <View style={styles.headerActions}>
        <View style={styles.operatorPill}>
          <UserRound color="#1D4ED8" size={15} strokeWidth={2.1} />
          <Text numberOfLines={1} style={styles.operatorText}>
            {currentUser.nome}
          </Text>
        </View>
        <Text style={styles.modeBadgeDark}>{isMock ? 'Mock' : 'API'}</Text>
        <Pressable
          accessibilityLabel="Sair"
          accessibilityRole="button"
          hitSlop={8}
          onPress={onLogout}
          style={styles.logoutButton}
        >
          <LogOut color="#FFFFFF" size={18} strokeWidth={2.2} />
        </Pressable>
      </View>
    </View>
  );
}

function StatsStrip({ finishedToday, openCount, todayCount }) {
  const stats = [
    {
      label: 'No prédio',
      value: openCount,
      icon: Users,
      color: '#1D4ED8',
      background: '#DBEAFE',
    },
    {
      label: 'Entradas hoje',
      value: todayCount,
      icon: DoorOpen,
      color: '#047857',
      background: '#D1FAE5',
    },
    {
      label: 'Saídas hoje',
      value: finishedToday,
      icon: Check,
      color: '#B45309',
      background: '#FEF3C7',
    },
  ];

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.statsScroller}
      contentContainerStyle={styles.statsContent}
    >
      {stats.map((stat) => {
        const Icon = stat.icon;
        return (
          <View key={stat.label} style={styles.statCard}>
            <View style={[styles.statIcon, { backgroundColor: stat.background }]}>
              <Icon color={stat.color} size={18} strokeWidth={2.2} />
            </View>
            <View>
              <Text style={styles.statValue}>{stat.value}</Text>
              <Text numberOfLines={1} style={styles.statLabel}>
                {stat.label}
              </Text>
            </View>
          </View>
        );
      })}
    </ScrollView>
  );
}

function RegisterScreen({
  booting,
  form,
  motivosVisita,
  onChangeForm,
  onSubmit,
  openRecords,
  saving,
  setores,
}) {
  return (
    <ScrollView
      contentContainerStyle={styles.screenScroll}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <SectionHeader
        icon={ClipboardCheck}
        kicker="Portaria"
        title="Registrar entrada"
      />

      <View style={styles.formPanel}>
        {booting ? (
          <LoadingBlock />
        ) : (
          <>
            <View style={styles.formGrid}>
              <Field
                icon={UserRound}
                label="Nome do visitante"
                onChangeText={(nome) => onChangeForm({ nome })}
                placeholder="Nome completo"
                value={form.nome}
              />
              <Field
                icon={FileText}
                label="Documento"
                onChangeText={(documento) => onChangeForm({ documento })}
                placeholder="CPF, RG ou CNH"
                value={form.documento}
              />
              <Field
                icon={Phone}
                keyboardType="phone-pad"
                label="Telefone"
                onChangeText={(telefone) => onChangeForm({ telefone })}
                placeholder="(38) 99999-0000"
                value={form.telefone}
              />
              <Field
                icon={Building2}
                label="Empresa ou órgão"
                onChangeText={(empresa) => onChangeForm({ empresa })}
                placeholder="Opcional"
                value={form.empresa}
              />
            </View>

            <ChoiceGroup
              label="Setor de destino"
              onChange={(setorId) => onChangeForm({ setorId })}
              options={setores.map((setor) => ({
                id: setor.id,
                label: setor.nome,
                caption: setor.sigla,
              }))}
              selectedId={form.setorId}
            />

            <ChoiceGroup
              label="Motivo"
              onChange={(motivoId) => onChangeForm({ motivoId })}
              options={motivosVisita.map((motivo) => ({
                id: motivo.id,
                label: motivo.descricao,
              }))}
              selectedId={form.motivoId}
            />

            <Field
              icon={ClipboardList}
              label="Observação"
              multiline
              onChangeText={(observacao) => onChangeForm({ observacao })}
              placeholder="Informação adicional"
              value={form.observacao}
            />

            <ActionButton
              disabled={saving}
              icon={DoorOpen}
              loading={saving}
              onPress={onSubmit}
              title="Registrar entrada"
              variant="success"
            />
          </>
        )}
      </View>

      <View style={styles.listSection}>
        <SectionHeader
          compact
          icon={DoorClosed}
          kicker={`${openRecords.length} ativos`}
          title="Acessos em aberto"
        />
        {openRecords.slice(0, 3).map((record) => (
          <RecordCard key={record.id} record={record} />
        ))}
        {openRecords.length === 0 ? <EmptyState title="Nenhum visitante no prédio" /> : null}
      </View>
    </ScrollView>
  );
}

function OpenAccessScreen({ onCancel, onFinish, records, saving }) {
  return (
    <ScrollView contentContainerStyle={styles.screenScroll} showsVerticalScrollIndicator={false}>
      <SectionHeader
        icon={DoorClosed}
        kicker={`${records.length} em aberto`}
        title="Registrar saídas"
      />

      {records.length === 0 ? (
        <EmptyState title="Todos os acessos foram finalizados" />
      ) : (
        records.map((record) => (
          <RecordCard
            key={record.id}
            onCancel={() => onCancel(record.id)}
            onFinish={() => onFinish(record.id)}
            record={record}
            saving={saving}
            showActions
          />
        ))
      )}
    </ScrollView>
  );
}

function HistoryScreen({
  filteredRecords,
  historySearch,
  historySector,
  historyStatus,
  setores,
  setHistorySearch,
  setHistorySector,
  setHistoryStatus,
}) {
  return (
    <ScrollView
      contentContainerStyle={styles.screenScroll}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <SectionHeader icon={History} kicker={`${filteredRecords.length} registros`} title="Histórico" />

      <Field
        autoCapitalize="none"
        icon={Search}
        label="Buscar"
        onChangeText={setHistorySearch}
        placeholder="Nome, documento ou setor"
        value={historySearch}
      />

      <ChoiceGroup
        icon={ListFilter}
        label="Status"
        onChange={setHistoryStatus}
        options={statusFilters}
        selectedId={historyStatus}
      />

      <ChoiceGroup
        label="Setor"
        onChange={setHistorySector}
        options={[
          { id: 'TODOS', label: 'Todos' },
          ...setores.map((setor) => ({ id: setor.id, label: setor.nome, caption: setor.sigla })),
        ]}
        selectedId={historySector}
      />

      {filteredRecords.length === 0 ? (
        <EmptyState title="Nenhum registro encontrado" />
      ) : (
        filteredRecords.map((record) => <RecordCard key={record.id} record={record} />)
      )}
    </ScrollView>
  );
}

function BottomNav({ activeScreen, onChange }) {
  return (
    <View style={styles.bottomNav}>
      {navItems.map((item) => {
        const Icon = item.icon;
        const isActive = activeScreen === item.key;
        return (
          <Pressable
            accessibilityRole="button"
            key={item.key}
            onPress={() => onChange(item.key)}
            style={[styles.navItem, isActive && styles.navItemActive]}
          >
            <Icon color={isActive ? '#1D4ED8' : '#64748B'} size={20} strokeWidth={2.3} />
            <Text numberOfLines={1} style={[styles.navLabel, isActive && styles.navLabelActive]}>
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function Field({
  autoCapitalize = 'sentences',
  icon: Icon,
  keyboardType = 'default',
  label,
  multiline = false,
  onChangeText,
  placeholder,
  rightElement,
  secureTextEntry = false,
  value,
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={[styles.inputShell, multiline && styles.inputShellMultiline]}>
        {Icon ? (
          <Icon
            color="#64748B"
            size={19}
            strokeWidth={2}
            style={multiline ? styles.inputIconMultiline : undefined}
          />
        ) : null}
        <TextInput
          autoCapitalize={autoCapitalize}
          keyboardType={keyboardType}
          multiline={multiline}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#94A3B8"
          secureTextEntry={secureTextEntry}
          style={[styles.input, multiline && styles.inputMultiline]}
          textAlignVertical={multiline ? 'top' : 'center'}
          value={value}
        />
        {rightElement}
      </View>
    </View>
  );
}

function ChoiceGroup({ icon: Icon, label, onChange, options, selectedId }) {
  return (
    <View style={styles.choiceGroup}>
      <View style={styles.choiceLabelRow}>
        {Icon ? <Icon color="#475569" size={16} strokeWidth={2.1} /> : null}
        <Text style={styles.fieldLabel}>{label}</Text>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.choiceRow}
      >
        {options.map((option) => {
          const selected = String(option.id) === String(selectedId);
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected }}
              key={option.id}
              onPress={() => onChange(option.id)}
              style={[styles.choiceChip, selected && styles.choiceChipActive]}
            >
              {option.caption ? (
                <Text style={[styles.choiceCaption, selected && styles.choiceCaptionActive]}>
                  {option.caption}
                </Text>
              ) : null}
              <Text
                numberOfLines={1}
                style={[styles.choiceText, selected && styles.choiceTextActive]}
              >
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

function ActionButton({
  disabled = false,
  icon: Icon,
  loading = false,
  onPress,
  title,
  variant = 'primary',
  compact = false,
}) {
  const variantStyle = {
    primary: {
      container: styles.buttonPrimary,
      text: styles.buttonTextLight,
      icon: '#FFFFFF',
    },
    success: {
      container: styles.buttonSuccess,
      text: styles.buttonTextLight,
      icon: '#FFFFFF',
    },
    danger: {
      container: styles.buttonDanger,
      text: styles.buttonTextLight,
      icon: '#FFFFFF',
    },
    neutral: {
      container: styles.buttonNeutral,
      text: styles.buttonTextDark,
      icon: '#1E293B',
    },
  }[variant];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.actionButton,
        compact && styles.actionButtonCompact,
        variantStyle.container,
        disabled && styles.buttonDisabled,
        pressed && !disabled && styles.buttonPressed,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={variantStyle.icon} size="small" />
      ) : Icon ? (
        <Icon color={variantStyle.icon} size={compact ? 16 : 18} strokeWidth={2.3} />
      ) : null}
      <Text
        adjustsFontSizeToFit
        numberOfLines={1}
        style={[styles.actionButtonText, compact && styles.actionButtonTextCompact, variantStyle.text]}
      >
        {title}
      </Text>
    </Pressable>
  );
}

function SectionHeader({ compact = false, icon: Icon, kicker, title }) {
  return (
    <View style={[styles.sectionHeader, compact && styles.sectionHeaderCompact]}>
      <View style={styles.sectionIcon}>
        <Icon color="#1D4ED8" size={20} strokeWidth={2.2} />
      </View>
      <View style={styles.sectionTextBlock}>
        <Text numberOfLines={1} style={styles.sectionKicker}>
          {kicker}
        </Text>
        <Text numberOfLines={1} style={styles.sectionTitle}>
          {title}
        </Text>
      </View>
    </View>
  );
}

function RecordCard({ onCancel, onFinish, record, saving = false, showActions = false }) {
  const meta = statusMeta[record.status] ?? statusMeta[statusAcesso.EM_ABERTO];

  return (
    <View style={styles.recordCard}>
      <View style={styles.recordTop}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{getInitials(record.visitante.nome)}</Text>
        </View>
        <View style={styles.recordIdentity}>
          <Text numberOfLines={1} style={styles.recordName}>
            {record.visitante.nome}
          </Text>
          <Text numberOfLines={1} style={styles.recordDocument}>
            {record.visitante.documento}
          </Text>
        </View>
        <View style={[styles.statusBadge, { backgroundColor: meta.background }]}>
          <Text style={[styles.statusText, { color: meta.color }]}>{meta.label}</Text>
        </View>
      </View>

      <View style={styles.recordInfoGrid}>
        <InfoPill icon={Building2} label={record.setorDestino.nome} />
        <InfoPill icon={ClipboardList} label={record.motivoVisita.descricao} />
        <InfoPill icon={DoorOpen} label={`Entrada ${formatTime(record.entrada)}`} />
        <InfoPill
          icon={DoorClosed}
          label={record.saida ? `Saída ${formatTime(record.saida)}` : 'Saída pendente'}
        />
      </View>

      {record.visitante.empresa || record.visitante.telefone || record.observacao ? (
        <View style={styles.recordNotes}>
          {record.visitante.empresa ? (
            <Text numberOfLines={1} style={styles.recordNoteText}>
              {record.visitante.empresa}
            </Text>
          ) : null}
          {record.visitante.telefone ? (
            <Text numberOfLines={1} style={styles.recordNoteText}>
              {record.visitante.telefone}
            </Text>
          ) : null}
          {record.observacao ? (
            <Text numberOfLines={2} style={styles.recordObservation}>
              {record.observacao}
            </Text>
          ) : null}
        </View>
      ) : null}

      {showActions ? (
        <View style={styles.cardActions}>
          <ActionButton
            compact
            disabled={saving}
            icon={XCircle}
            onPress={onCancel}
            title="Cancelar"
            variant="danger"
          />
          <ActionButton
            compact
            disabled={saving}
            icon={CheckCircle2}
            onPress={onFinish}
            title="Registrar saída"
            variant="success"
          />
        </View>
      ) : null}
    </View>
  );
}

function InfoPill({ icon: Icon, label }) {
  return (
    <View style={styles.infoPill}>
      <Icon color="#475569" size={15} strokeWidth={2.1} />
      <Text numberOfLines={1} style={styles.infoPillText}>
        {label}
      </Text>
    </View>
  );
}

function ErrorBanner({ compact = false, message }) {
  return (
    <View style={[styles.errorBanner, compact && styles.errorBannerCompact]}>
      <XCircle color="#B91C1C" size={18} strokeWidth={2.2} />
      <Text style={styles.errorText}>{message}</Text>
    </View>
  );
}

function EmptyState({ title }) {
  return (
    <View style={styles.emptyState}>
      <ClipboardList color="#94A3B8" size={28} strokeWidth={1.9} />
      <Text style={styles.emptyStateText}>{title}</Text>
    </View>
  );
}

function LoadingBlock() {
  return (
    <View style={styles.loadingBlock}>
      <ActivityIndicator color="#1D4ED8" size="small" />
      <Text style={styles.loadingText}>Carregando dados</Text>
    </View>
  );
}

function sortRecords(records) {
  return [...records].sort((a, b) => new Date(b.entrada).getTime() - new Date(a.entrada).getTime());
}

function normalize(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function formatTime(value) {
  return new Intl.DateTimeFormat('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
}

function getInitials(name) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  appFrame: {
    flex: 1,
    alignSelf: 'center',
    backgroundColor: '#F6F8FC',
    maxWidth: 920,
    width: '100%',
  },
  loginSafeArea: {
    flex: 1,
    backgroundColor: '#0F3D7A',
  },
  loginKeyboard: {
    flex: 1,
  },
  loginScroll: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24,
  },
  loginBrand: {
    alignItems: 'center',
    marginBottom: 26,
  },
  loginLogo: {
    alignItems: 'center',
    backgroundColor: '#1D4ED8',
    borderColor: '#93C5FD',
    borderRadius: 8,
    borderWidth: 1,
    height: 72,
    justifyContent: 'center',
    marginBottom: 16,
    width: 72,
  },
  loginTitle: {
    color: '#FFFFFF',
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: 0,
    textAlign: 'center',
  },
  loginSubtitle: {
    color: '#BFDBFE',
    fontSize: 14,
    fontWeight: '600',
    marginTop: 6,
    textAlign: 'center',
  },
  loginPanel: {
    alignSelf: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    gap: 14,
    maxWidth: 460,
    padding: 18,
    shadowColor: '#0F172A',
    shadowOffset: { height: 12, width: 0 },
    shadowOpacity: 0.18,
    shadowRadius: 24,
    width: '100%',
    elevation: 8,
  },
  panelHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  panelTitle: {
    color: '#0F172A',
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: 0,
  },
  modeBadge: {
    backgroundColor: '#EFF6FF',
    borderColor: '#BFDBFE',
    borderRadius: 8,
    borderWidth: 1,
    color: '#1D4ED8',
    fontSize: 12,
    fontWeight: '800',
    overflow: 'hidden',
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  header: {
    alignItems: 'center',
    backgroundColor: '#0F3D7A',
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 76,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  headerMain: {
    alignItems: 'center',
    flex: 1,
    flexDirection: 'row',
    gap: 10,
    minWidth: 0,
  },
  headerLogo: {
    alignItems: 'center',
    backgroundColor: '#1D4ED8',
    borderRadius: 8,
    height: 42,
    justifyContent: 'center',
    width: 42,
  },
  headerTextBlock: {
    flex: 1,
    minWidth: 0,
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: 0,
  },
  headerSubtitle: {
    color: '#BFDBFE',
    fontSize: 12,
    fontWeight: '700',
    marginTop: 2,
  },
  headerActions: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  operatorPill: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    flexDirection: 'row',
    gap: 6,
    maxWidth: 142,
    paddingHorizontal: 9,
    paddingVertical: 7,
  },
  operatorText: {
    color: '#1E293B',
    flexShrink: 1,
    fontSize: 12,
    fontWeight: '800',
  },
  modeBadgeDark: {
    backgroundColor: '#D1FAE5',
    borderRadius: 8,
    color: '#047857',
    fontSize: 11,
    fontWeight: '900',
    overflow: 'hidden',
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  logoutButton: {
    alignItems: 'center',
    borderColor: 'rgba(255,255,255,0.2)',
    borderRadius: 8,
    borderWidth: 1,
    height: 34,
    justifyContent: 'center',
    width: 34,
  },
  statsScroller: {
    backgroundColor: '#FFFFFF',
    borderBottomColor: '#E2E8F0',
    borderBottomWidth: 1,
    maxHeight: 94,
  },
  statsContent: {
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  statCard: {
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 10,
    minWidth: 148,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  statIcon: {
    alignItems: 'center',
    borderRadius: 8,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  statValue: {
    color: '#0F172A',
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: 0,
  },
  statLabel: {
    color: '#64748B',
    fontSize: 12,
    fontWeight: '700',
    marginTop: 1,
  },
  screenFrame: {
    flex: 1,
  },
  screenScroll: {
    gap: 14,
    padding: 14,
    paddingBottom: 26,
  },
  sectionHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
  },
  sectionHeaderCompact: {
    marginTop: 2,
  },
  sectionIcon: {
    alignItems: 'center',
    backgroundColor: '#DBEAFE',
    borderRadius: 8,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  sectionTextBlock: {
    flex: 1,
    minWidth: 0,
  },
  sectionKicker: {
    color: '#64748B',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0,
    textTransform: 'uppercase',
  },
  sectionTitle: {
    color: '#0F172A',
    fontSize: 21,
    fontWeight: '900',
    letterSpacing: 0,
    marginTop: 1,
  },
  formPanel: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
    borderRadius: 8,
    borderWidth: 1,
    gap: 14,
    padding: 14,
  },
  formGrid: {
    gap: 12,
  },
  field: {
    gap: 7,
  },
  fieldLabel: {
    color: '#334155',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0,
  },
  inputShell: {
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderColor: '#CBD5E1',
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 9,
    minHeight: 48,
    paddingHorizontal: 12,
  },
  inputShellMultiline: {
    alignItems: 'flex-start',
    minHeight: 92,
    paddingTop: 12,
  },
  inputIconMultiline: {
    marginTop: 2,
  },
  input: {
    color: '#0F172A',
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    minHeight: 46,
    padding: 0,
  },
  inputMultiline: {
    minHeight: 70,
    paddingTop: 0,
  },
  inputIconButton: {
    alignItems: 'center',
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  choiceGroup: {
    gap: 8,
  },
  choiceLabelRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  choiceRow: {
    gap: 8,
    paddingRight: 8,
  },
  choiceChip: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#CBD5E1',
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 7,
    maxWidth: 210,
    minHeight: 42,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  choiceChipActive: {
    backgroundColor: '#EAF2FF',
    borderColor: '#1D4ED8',
  },
  choiceCaption: {
    backgroundColor: '#E2E8F0',
    borderRadius: 6,
    color: '#475569',
    fontSize: 11,
    fontWeight: '900',
    overflow: 'hidden',
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  choiceCaptionActive: {
    backgroundColor: '#1D4ED8',
    color: '#FFFFFF',
  },
  choiceText: {
    color: '#334155',
    flexShrink: 1,
    fontSize: 13,
    fontWeight: '800',
  },
  choiceTextActive: {
    color: '#1D4ED8',
  },
  actionButton: {
    alignItems: 'center',
    borderRadius: 8,
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  actionButtonCompact: {
    flex: 1,
    minHeight: 42,
    minWidth: 132,
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  buttonPrimary: {
    backgroundColor: '#1D4ED8',
  },
  buttonSuccess: {
    backgroundColor: '#047857',
  },
  buttonDanger: {
    backgroundColor: '#DC2626',
  },
  buttonNeutral: {
    backgroundColor: '#E2E8F0',
  },
  buttonDisabled: {
    opacity: 0.62,
  },
  buttonPressed: {
    opacity: 0.86,
  },
  actionButtonText: {
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 0,
  },
  actionButtonTextCompact: {
    fontSize: 13,
  },
  buttonTextLight: {
    color: '#FFFFFF',
  },
  buttonTextDark: {
    color: '#1E293B',
  },
  listSection: {
    gap: 10,
  },
  recordCard: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
    borderRadius: 8,
    borderWidth: 1,
    gap: 12,
    padding: 13,
  },
  recordTop: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
  },
  avatar: {
    alignItems: 'center',
    backgroundColor: '#0F3D7A',
    borderRadius: 8,
    height: 42,
    justifyContent: 'center',
    width: 42,
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 0,
  },
  recordIdentity: {
    flex: 1,
    minWidth: 0,
  },
  recordName: {
    color: '#0F172A',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 0,
  },
  recordDocument: {
    color: '#64748B',
    fontSize: 12,
    fontWeight: '700',
    marginTop: 2,
  },
  statusBadge: {
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '900',
  },
  recordInfoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  infoPill: {
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 6,
    maxWidth: '100%',
    minHeight: 32,
    paddingHorizontal: 9,
    paddingVertical: 7,
  },
  infoPillText: {
    color: '#475569',
    flexShrink: 1,
    fontSize: 12,
    fontWeight: '800',
  },
  recordNotes: {
    borderLeftColor: '#CBD5E1',
    borderLeftWidth: 3,
    gap: 3,
    paddingLeft: 10,
  },
  recordNoteText: {
    color: '#475569',
    fontSize: 12,
    fontWeight: '700',
  },
  recordObservation: {
    color: '#334155',
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 17,
  },
  cardActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 9,
  },
  bottomNav: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderTopColor: '#E2E8F0',
    borderTopWidth: 1,
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  navItem: {
    alignItems: 'center',
    borderRadius: 8,
    flex: 1,
    gap: 4,
    minHeight: 54,
    justifyContent: 'center',
  },
  navItemActive: {
    backgroundColor: '#EAF2FF',
  },
  navLabel: {
    color: '#64748B',
    fontSize: 12,
    fontWeight: '800',
  },
  navLabelActive: {
    color: '#1D4ED8',
  },
  errorBanner: {
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 8,
    marginHorizontal: 14,
    marginTop: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  errorBannerCompact: {
    marginHorizontal: 0,
    marginTop: 0,
  },
  errorText: {
    color: '#991B1B',
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 17,
  },
  emptyState: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
    borderRadius: 8,
    borderWidth: 1,
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 24,
  },
  emptyStateText: {
    color: '#64748B',
    fontSize: 14,
    fontWeight: '800',
    textAlign: 'center',
  },
  loadingBlock: {
    alignItems: 'center',
    gap: 10,
    minHeight: 160,
    justifyContent: 'center',
  },
  loadingText: {
    color: '#64748B',
    fontSize: 13,
    fontWeight: '800',
  },
});
