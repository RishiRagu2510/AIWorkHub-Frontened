import { useState, useMemo, useEffect, useRef } from 'react';
import { useCreateDemandMutation, useUpdateDemandMutation } from '@shared/services/api/recruitment';
import { useEmployeeReferencesQuery } from '@shared/services/api/employees';
import { useAccountsQuery, useProjectsQuery } from '@shared/services/api/api';

function CustomSelect({
  value,
  onChange,
  options,
  placeholder = 'Select…',
  disabled = false,
  borderColor = '#cbd5e1',
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const selected = options.find((opt) => String(opt.value) === String(value));

  return (
    <div ref={containerRef} style={{ position: 'relative', width: '100%' }}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setOpen((prev) => !prev)}
        style={{
          width: '100%',
          padding: '9px 12px',
          border: `1.5px solid ${open ? '#ea580c' : borderColor}`,
          borderRadius: '8px',
          fontSize: '0.88rem',
          background: disabled ? '#f8fafc' : '#ffffff',
          color: selected ? '#0f172a' : '#64748b',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          cursor: disabled ? 'not-allowed' : 'pointer',
          textAlign: 'left',
          boxShadow: open ? '0 0 0 3px rgba(234, 88, 12, 0.12)' : 'none',
          transition: 'border-color 0.15s ease, box-shadow 0.15s ease',
        }}
      >
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: selected ? 500 : 400 }}>
          {selected ? selected.label : placeholder}
        </span>
        <svg
          width="14"
          height="14"
          viewBox="0 0 20 20"
          fill="none"
          style={{
            flexShrink: 0,
            color: '#64748b',
            transform: open ? 'rotate(180deg)' : 'rotate(0deg)',
            transition: 'transform 0.15s ease',
          }}
        >
          <path d="M5 7.5L10 12.5L15 7.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 4px)',
            left: 0,
            right: 0,
            zIndex: 50,
            background: '#ffffff',
            border: '1px solid #e2e8f0',
            borderRadius: '10px',
            boxShadow: '0 10px 25px rgba(15, 23, 42, 0.12)',
            maxHeight: '220px',
            overflowY: 'auto',
            padding: '4px',
          }}
        >
          {options.length === 0 ? (
            <div style={{ padding: '10px 12px', fontSize: '0.84rem', color: '#94a3b8' }}>No options</div>
          ) : (
            options.map((opt) => {
              const isSelected = String(opt.value) === String(value);
              return (
                <button
                  key={String(opt.value)}
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  style={{
                    width: '100%',
                    padding: '8px 10px',
                    border: 'none',
                    borderRadius: '6px',
                    background: isSelected ? '#fff7ed' : 'transparent',
                    color: isSelected ? '#c2410c' : '#1e293b',
                    fontWeight: isSelected ? 600 : 400,
                    fontSize: '0.86rem',
                    textAlign: 'left',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{opt.label}</span>
                  {isSelected && <span style={{ fontSize: '0.8rem', color: '#ea580c' }}>✓</span>}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

export default function CreateDemandModal({ open, onClose, onCreated, initialDemand = null }) {
  const [createDemand, { isLoading: creating }] = useCreateDemandMutation();
  const [updateDemand, { isLoading: updating }] = useUpdateDemandMutation();
  const isLoading = creating || updating;
  const { data: refs = [] } = useEmployeeReferencesQuery(undefined, { skip: !open });
  const { data: accountsRaw = [], isLoading: accountsLoading } = useAccountsQuery(undefined, { skip: !open });
  const { data: projectsRaw = [], isLoading: projectsLoading } = useProjectsQuery(undefined, { skip: !open });

  const departments = useMemo(
    () => (Array.isArray(refs) ? refs.filter((r) => r.kind === 'DEPARTMENT') : []),
    [refs]
  );

  const activeProjects = useMemo(() => {
    const list = Array.isArray(projectsRaw) ? projectsRaw : [];
    return list.filter((p) => !p.status || p.status.toUpperCase() === 'ACTIVE');
  }, [projectsRaw]);

  // Merge GridHub Accounts endpoint with account info on projects
  const gridhubAccounts = useMemo(() => {
    const byId = new Map();
    if (Array.isArray(accountsRaw)) {
      accountsRaw.forEach((a) => {
        if (!a.status || a.status.toUpperCase() === 'ACTIVE') {
          byId.set(String(a.id), { id: String(a.id), name: a.name });
        }
      });
    }
    activeProjects.forEach((p) => {
      if (p.accountId != null && !byId.has(String(p.accountId))) {
        byId.set(String(p.accountId), {
          id: String(p.accountId),
          name: p.accountName || p.name || `Account #${p.accountId}`,
        });
      }
    });
    return Array.from(byId.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [accountsRaw, activeProjects]);

  const [step, setStep] = useState(1);
  const [title, setTitle] = useState(initialDemand?.title || '');
  const [description, setDescription] = useState(initialDemand?.description || '');
  const [departmentId, setDepartmentId] = useState(initialDemand?.departmentId ? String(initialDemand.departmentId) : '');
  const [accountId, setAccountId] = useState('');
  const [projectId, setProjectId] = useState(initialDemand?.projectId ? String(initialDemand.projectId) : '');
  const parsedLoc = (initialDemand?.location && initialDemand.location !== '—' ? initialDemand.location : '').split(' · ');
  const [location, setLocation] = useState(parsedLoc[0] || 'Remote');
  const [workMode, setWorkMode] = useState(parsedLoc[1] || 'Remote');
  const [experienceLevel, setExperienceLevel] = useState(initialDemand?.experienceLevel || 'Senior');
  const [experienceYears, setExperienceYears] = useState('');
  const [priority, setPriority] = useState(initialDemand?.priority && initialDemand.priority !== '—' ? initialDemand.priority : 'High');
  const [employmentType, setEmploymentType] = useState(initialDemand?.employmentType || 'FullTime');
  const [headcount, setHeadcount] = useState(initialDemand?.openings || 1);
  const [utilisation, setUtilisation] = useState(100);
  const savedDates = useMemo(() => {
    if (!initialDemand?.rawId) return {};
    try {
      return JSON.parse(localStorage.getItem(`TD_DEMAND_DATES:${initialDemand.rawId}`) || '{}');
    } catch {
      return {};
    }
  }, [initialDemand?.rawId]);
  const [startDate, setStartDate] = useState(
    (initialDemand?.startDate ? String(initialDemand.startDate).slice(0, 10) : '') || savedDates.startDate || ''
  );
  const [targetDate, setTargetDate] = useState(
    (initialDemand?.targetDate ? String(initialDemand.targetDate).slice(0, 10) : '') || savedDates.targetDate || ''
  );
  const [clientInterview, setClientInterview] = useState(false);
  const [mandatorySkillInput, setMandatorySkillInput] = useState('');
  const [optionalSkillInput, setOptionalSkillInput] = useState('');
  const [mandatorySkills, setMandatorySkills] = useState(() => {
    const raw = initialDemand?.rawSkills;
    if (Array.isArray(raw) && raw.length > 0) {
      return raw.filter((s) => s.isRequired !== false).map((s) => s.skillName || s).filter(Boolean);
    }
    return Array.isArray(initialDemand?.skills) ? initialDemand.skills : [];
  });
  const [optionalSkills, setOptionalSkills] = useState(() => {
    const raw = initialDemand?.rawSkills;
    if (Array.isArray(raw) && raw.length > 0) {
      return raw.filter((s) => s.isRequired === false).map((s) => s.skillName || s).filter(Boolean);
    }
    return [];
  });
  const [error, setError] = useState(null);

  const filteredProjects = useMemo(() => {
    if (!accountId) return activeProjects;
    return activeProjects.filter((p) => String(p.accountId) === String(accountId));
  }, [activeProjects, accountId]);

  const selectedProject = useMemo(
    () => activeProjects.find((p) => String(p.id) === String(projectId)),
    [activeProjects, projectId]
  );

  const effectiveAccountId = accountId || (selectedProject?.accountId != null ? String(selectedProject.accountId) : '');

  const selectedAccount = useMemo(
    () => gridhubAccounts.find((a) => String(a.id) === String(effectiveAccountId)),
    [gridhubAccounts, effectiveAccountId]
  );

  if (!open) return null;

  const handleAccountChange = (nextAccountId) => {
    setAccountId(nextAccountId);
    if (!nextAccountId) {
      setProjectId('');
      return;
    }
    const matchingProjects = activeProjects.filter((p) => String(p.accountId) === String(nextAccountId));
    if (matchingProjects.length === 1) {
      setProjectId(String(matchingProjects[0].id));
    } else if (!matchingProjects.some((p) => String(p.id) === String(projectId))) {
      setProjectId('');
    }
  };

  const handleProjectChange = (nextProjectId) => {
    setProjectId(nextProjectId);
    const chosen = activeProjects.find((p) => String(p.id) === String(nextProjectId));
    if (chosen?.accountId != null) {
      setAccountId(String(chosen.accountId));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (step < 4) {
      handleNext();
      return;
    }
    setError(null);

    if (!title.trim()) {
      setError('Job title is required.');
      return;
    }

    if (!projectId) {
      setError('Please select a GridHub Account & Project so hired candidates or accepted bench employees can be allocated.');
      return;
    }

    if (!description.trim()) {
      setError('Job description is required.');
      return;
    }

    const skills = [
      ...mandatorySkills.map((skillName) => ({
        skillName,
        isRequired: true,
        minYearsExperience: Number(experienceYears) || 3,
        proficiency: 4,
      })),
      ...optionalSkills.map((skillName) => ({
        skillName,
        isRequired: false,
        minYearsExperience: Number(experienceYears) || 2,
        proficiency: 3,
      })),
    ];

    try {
      const payload = {
        title: title.trim(),
        description: description.trim(),
        departmentId: departmentId ? Number(departmentId) : null,
        projectId: Number(projectId),
        headcount: Number(headcount) || 1,
        experienceLevel,
        location: location.trim() || workMode || 'Remote',
        employmentType,
        priority,
        startDate: startDate || null,
        targetDate: targetDate || null,
        skills: skills.length > 0 ? skills : undefined,
      };
      let savedResult;
      if (initialDemand?.rawId) {
        savedResult = await updateDemand({ id: initialDemand.rawId, ...payload }).unwrap();
      } else {
        savedResult = await createDemand(payload).unwrap();
      }
      const savedId = initialDemand?.rawId || savedResult?.id;
      if (savedId && (startDate || targetDate)) {
        try {
          localStorage.setItem(
            `TD_DEMAND_DATES:${savedId}`,
            JSON.stringify({ startDate: startDate || '', targetDate: targetDate || '' })
          );
        } catch {
          // ignore storage errors
        }
      }

      setTitle('');
      setDescription('');
      setMandatorySkills([]);
      setOptionalSkills([]);
      setStep(1);
      if (onCreated) onCreated();
      onClose();
    } catch (err) {
      setError(err?.data?.message || err?.data?.error || err.message || 'Failed to create demand.');
    }
  };

  const STEPS = [
    { id: 1, label: 'Project Details' },
    { id: 2, label: 'Staffing Requirements' },
    { id: 3, label: 'Job Description' },
    { id: 4, label: 'Required Skills' },
  ];

  const selectedDeptName = departments.find((d) => String(d.id) === String(departmentId))?.name || '—';

  const handleNext = () => {
    setError(null);
    if (step === 1) {
      if (!title.trim()) {
        setError('Role title is required.');
        return;
      }
      if (!projectId) {
        setError('Please select a GridHub Account & Project.');
        return;
      }
    }
    if (step === 2 && targetDate && startDate && startDate <= targetDate) {
      setError('Onboarding / Start Date must be greater than Target Date.');
      return;
    }
    if (step === 3 && !description.trim()) {
      setError('Job description is required.');
      return;
    }
    setStep((s) => Math.min(4, s + 1));
  };

  const addSkill = (type) => {
    if (type === 'mandatory' && mandatorySkillInput.trim()) {
      const val = mandatorySkillInput.trim();
      if (!mandatorySkills.includes(val)) setMandatorySkills([...mandatorySkills, val]);
      setMandatorySkillInput('');
    } else if (type === 'optional' && optionalSkillInput.trim()) {
      const val = optionalSkillInput.trim();
      if (!optionalSkills.includes(val)) setOptionalSkills([...optionalSkills, val]);
      setOptionalSkillInput('');
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.65)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 9999,
        padding: '20px',
      }}
    >
      <div
        style={{
          background: '#ffffff',
          borderRadius: '16px',
          width: '100%',
          maxWidth: '980px',
          maxHeight: '90vh',
          overflowY: 'auto',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '18px 24px',
            borderBottom: '1px solid #e2e8f0',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div>
            <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#ea580c', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              NEW DEMAND · PM · STEP {step} OF 4
            </span>
            <h2 style={{ margin: '2px 0 0', fontSize: '1.2rem', fontWeight: 700, color: '#0f172a' }}>
              {STEPS[step - 1].label}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{ background: 'none', border: 'none', fontSize: '1.35rem', color: '#64748b', cursor: 'pointer', lineHeight: 1 }}
            aria-label="Close modal"
          >
            ✕
          </button>
        </div>

        {/* Stepper Bar */}
        <div
          style={{
            padding: '14px 24px',
            borderBottom: '1px solid #e2e8f0',
            background: '#f8fafc',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            overflowX: 'auto',
          }}
        >
          {STEPS.map((s, idx) => {
            const isDone = step > s.id;
            const isCurrent = step === s.id;
            return (
              <div key={s.id} style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: idx < STEPS.length - 1 ? 1 : 'none' }}>
                <button
                  type="button"
                  onClick={() => s.id < step && setStep(s.id)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                    background: 'none',
                    border: 'none',
                    padding: 0,
                    cursor: s.id < step ? 'pointer' : 'default',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <span
                    style={{
                      width: '24px',
                      height: '24px',
                      borderRadius: '999px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      background: isDone || isCurrent ? '#ea580c' : '#e2e8f0',
                      color: isDone || isCurrent ? '#ffffff' : '#64748b',
                    }}
                  >
                    {isDone ? '✓' : s.id}
                  </span>
                  <span
                    style={{
                      fontSize: '0.82rem',
                      fontWeight: isCurrent ? 700 : 500,
                      color: isCurrent || isDone ? '#0f172a' : '#64748b',
                    }}
                  >
                    {s.label}
                  </span>
                </button>
                {idx < STEPS.length - 1 && (
                  <div style={{ flex: 1, height: '2px', background: isDone ? '#ea580c' : '#e2e8f0', minWidth: '16px' }} />
                )}
              </div>
            );
          })}
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
          {/* 2-Column Body: Form Left + Preview Right */}
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 280px', flex: 1 }}>
            <div style={{ padding: '22px 24px', display: 'flex', flexDirection: 'column', gap: '16px', borderRight: '1px solid #e2e8f0' }}>
              {error && (
                <div style={{ padding: '10px 14px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '8px', color: '#b91c1c', fontSize: '0.84rem' }}>
                  {error}
                </div>
              )}

              {step === 1 && (
                <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: '14px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase', marginBottom: '6px' }}>
                      Role Title *
                    </label>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g. Cloud Engineer"
                      style={{ width: '100%', padding: '9px 12px', border: '1.5px solid #cbd5e1', borderRadius: '8px', fontSize: '0.88rem', boxSizing: 'border-box' }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase', marginBottom: '6px' }}>
                      GridHub Account *
                    </label>
                    <CustomSelect
                      value={effectiveAccountId}
                      onChange={handleAccountChange}
                      disabled={accountsLoading || projectsLoading}
                      placeholder={accountsLoading ? 'Loading accounts…' : 'Select GridHub Account'}
                      options={gridhubAccounts.map((acc) => ({ value: acc.id, label: acc.name }))}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase', marginBottom: '6px' }}>
                      Project Name *
                    </label>
                    <CustomSelect
                      value={projectId}
                      onChange={handleProjectChange}
                      disabled={projectsLoading}
                      borderColor={!projectId ? '#f59e0b' : '#cbd5e1'}
                      placeholder={projectsLoading ? 'Loading projects…' : 'Select a project you manage'}
                      options={filteredProjects.map((p) => ({
                        value: p.id,
                        label: `${p.projectName || p.displayName || p.key} (${p.key})`,
                      }))}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase', marginBottom: '6px' }}>
                      Department
                    </label>
                    <CustomSelect
                      value={departmentId}
                      onChange={setDepartmentId}
                      placeholder="Select Department"
                      options={[
                        { value: '', label: 'Unassigned' },
                        ...departments.map((d) => ({ value: d.id, label: d.name })),
                      ]}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase', marginBottom: '6px' }}>
                      Location
                    </label>
                    <input
                      type="text"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder="e.g. UK, London"
                      style={{ width: '100%', padding: '9px 12px', border: '1.5px solid #cbd5e1', borderRadius: '8px', fontSize: '0.88rem', boxSizing: 'border-box' }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase', marginBottom: '6px' }}>
                      Work Mode
                    </label>
                    <CustomSelect
                      value={workMode}
                      onChange={setWorkMode}
                      options={[
                        { value: 'Remote', label: 'Remote' },
                        { value: 'Hybrid', label: 'Hybrid' },
                        { value: 'Onsite', label: 'Onsite' },
                      ]}
                    />
                  </div>
                </div>
              )}

              {step === 2 && (
                <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: '14px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase', marginBottom: '6px' }}>
                      Priority
                    </label>
                    <CustomSelect
                      value={priority}
                      onChange={setPriority}
                      options={[
                        { value: 'Critical', label: 'Critical' },
                        { value: 'High', label: 'High' },
                        { value: 'Medium', label: 'Medium' },
                        { value: 'Low', label: 'Low' },
                      ]}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase', marginBottom: '6px' }}>
                      Onboarding / Start Date
                    </label>
                    <input
                      type="date"
                      value={startDate}
                      min={
                        targetDate
                          ? new Date(new Date(targetDate).getTime() + 86400000).toISOString().split('T')[0]
                          : undefined
                      }
                      onChange={(e) => setStartDate(e.target.value)}
                      style={{ width: '100%', padding: '8px 12px', border: '1.5px solid #cbd5e1', borderRadius: '8px', fontSize: '0.88rem', boxSizing: 'border-box' }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase', marginBottom: '6px' }}>
                      Employment Type
                    </label>
                    <CustomSelect
                      value={employmentType}
                      onChange={setEmploymentType}
                      options={[
                        { value: 'FullTime', label: 'Full-Time' },
                        { value: 'Contract', label: 'Contract' },
                        { value: 'PartTime', label: 'Part-Time' },
                      ]}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase', marginBottom: '6px' }}>
                      Seniority Level
                    </label>
                    <CustomSelect
                      value={experienceLevel}
                      onChange={setExperienceLevel}
                      options={[
                        { value: 'Junior', label: 'Junior (1-3 yrs)' },
                        { value: 'Mid', label: 'Mid-Level (3-5 yrs)' },
                        { value: 'Senior', label: 'Senior (5-8 yrs)' },
                        { value: 'Lead', label: 'Lead / Architect (8+ yrs)' },
                      ]}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase', marginBottom: '6px' }}>
                      Experience (Years)
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="30"
                      value={experienceYears}
                      onChange={(e) => setExperienceYears(e.target.value)}
                      placeholder="e.g. 5"
                      style={{ width: '100%', padding: '9px 12px', border: '1.5px solid #cbd5e1', borderRadius: '8px', fontSize: '0.88rem', boxSizing: 'border-box' }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase', marginBottom: '6px' }}>
                      Openings (Headcount)
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="50"
                      value={headcount}
                      onChange={(e) => setHeadcount(e.target.value)}
                      style={{ width: '100%', padding: '9px 12px', border: '1.5px solid #cbd5e1', borderRadius: '8px', fontSize: '0.88rem', boxSizing: 'border-box' }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase', marginBottom: '6px' }}>
                      Target Date
                    </label>
                    <input
                      type="date"
                      value={targetDate}
                      onChange={(e) => setTargetDate(e.target.value)}
                      style={{ width: '100%', padding: '8px 12px', border: '1.5px solid #cbd5e1', borderRadius: '8px', fontSize: '0.88rem', boxSizing: 'border-box' }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase', marginBottom: '6px' }}>
                      Utilisation (%)
                    </label>
                    <input
                      type="number"
                      min="10"
                      max="100"
                      value={utilisation}
                      onChange={(e) => setUtilisation(e.target.value)}
                      style={{ width: '100%', padding: '9px 12px', border: '1.5px solid #cbd5e1', borderRadius: '8px', fontSize: '0.88rem', boxSizing: 'border-box' }}
                    />
                  </div>

                  <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '8px', borderTop: '1px solid #e2e8f0' }}>
                    <span style={{ fontSize: '0.76rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase' }}>
                      Client Interview Required
                    </span>
                    <button
                      type="button"
                      onClick={() => setClientInterview((v) => !v)}
                      style={{
                        padding: '4px 12px',
                        borderRadius: '999px',
                        border: '1px solid #cbd5e1',
                        background: clientInterview ? '#ea580c' : '#f1f5f9',
                        color: clientInterview ? '#ffffff' : '#475569',
                        fontSize: '0.78rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      {clientInterview ? 'Yes' : 'No'}
                    </button>
                  </div>
                </div>
              )}

              {step === 3 && (
                <div>
                  <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 700, color: '#0f172a', marginBottom: '8px' }}>
                    Job description *
                  </label>
                  <textarea
                    rows={8}
                    maxLength={2000}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Write the JD… Outline responsibilities, project goals, and team expectations."
                    style={{
                      width: '100%',
                      padding: '12px',
                      border: '1.5px solid #cbd5e1',
                      borderRadius: '10px',
                      fontSize: '0.88rem',
                      resize: 'vertical',
                      boxSizing: 'border-box',
                    }}
                  />
                  <div style={{ marginTop: '6px', fontSize: '0.76rem', color: '#64748b' }}>
                    {description.length}/2000
                  </div>
                </div>
              )}

              {step === 4 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase', marginBottom: '6px' }}>
                      Mandatory Skills (Required)
                    </label>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <input
                        type="text"
                        value={mandatorySkillInput}
                        onChange={(e) => setMandatorySkillInput(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addSkill('mandatory'))}
                        placeholder="Add a mandatory skill (e.g. Terraform)"
                        style={{ flex: 1, padding: '9px 12px', border: '1.5px solid #cbd5e1', borderRadius: '8px', fontSize: '0.88rem' }}
                      />
                      <button
                        type="button"
                        onClick={() => addSkill('mandatory')}
                        style={{ padding: '9px 16px', borderRadius: '8px', border: 'none', background: '#ea580c', color: '#ffffff', fontWeight: 600, fontSize: '0.86rem', cursor: 'pointer' }}
                      >
                        + Add
                      </button>
                    </div>
                    {mandatorySkills.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '8px' }}>
                        {mandatorySkills.map((sk) => (
                          <span key={sk} style={{ padding: '4px 10px', borderRadius: '999px', background: '#fff7ed', border: '1px solid #fed7aa', color: '#c2410c', fontSize: '0.78rem', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                            {sk}
                            <button type="button" onClick={() => setMandatorySkills(mandatorySkills.filter((s) => s !== sk))} style={{ background: 'none', border: 'none', color: '#c2410c', cursor: 'pointer', padding: 0, fontWeight: 700 }}>×</button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase', marginBottom: '6px' }}>
                      Optional Skills
                    </label>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <input
                        type="text"
                        value={optionalSkillInput}
                        onChange={(e) => setOptionalSkillInput(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addSkill('optional'))}
                        placeholder="Add an optional skill"
                        style={{ flex: 1, padding: '9px 12px', border: '1.5px solid #cbd5e1', borderRadius: '8px', fontSize: '0.88rem' }}
                      />
                      <button
                        type="button"
                        onClick={() => addSkill('optional')}
                        style={{ padding: '9px 16px', borderRadius: '8px', border: 'none', background: '#ea580c', color: '#ffffff', fontWeight: 600, fontSize: '0.86rem', cursor: 'pointer' }}
                      >
                        + Add
                      </button>
                    </div>
                    {optionalSkills.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '8px' }}>
                        {optionalSkills.map((sk) => (
                          <span key={sk} style={{ padding: '4px 10px', borderRadius: '999px', background: '#f1f5f9', border: '1px solid #cbd5e1', color: '#334155', fontSize: '0.78rem', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                            {sk}
                            <button type="button" onClick={() => setOptionalSkills(optionalSkills.filter((s) => s !== sk))} style={{ background: 'none', border: 'none', color: '#64748b', cursor: 'pointer', padding: 0, fontWeight: 700 }}>×</button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Live Preview Sidebar */}
            <div style={{ padding: '20px', background: '#f8fafc', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                Preview
              </div>
              {[
                ['Project', selectedProject ? (selectedProject.projectName || selectedProject.displayName || selectedProject.key) : '—'],
                ['Role', title.trim() || '—'],
                ['Client', selectedAccount?.name || '—'],
                ['Department', selectedDeptName],
                ['Location', [location.trim(), workMode].filter(Boolean).join(' · ') || '—'],
                ['Priority', priority || '—'],
                ['Openings', String(headcount || 1)],
                ['Seniority', experienceLevel || '—'],
                ['Target', targetDate || '—'],
                ['Start', startDate || 'Flexible'],
              ].map(([k, v]) => (
                <div key={k} style={{ display: 'flex', justifyContent: 'space-between', gap: '10px', fontSize: '0.82rem' }}>
                  <span style={{ color: '#64748b' }}>{k}</span>
                  <span style={{ fontWeight: 600, color: '#0f172a', textAlign: 'right' }}>{v}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Footer */}
          <div
            style={{
              padding: '14px 24px',
              borderTop: '1px solid #e2e8f0',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              background: '#ffffff',
            }}
          >
            <button
              type="button"
              onClick={onClose}
              style={{ padding: '8px 16px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#ffffff', color: '#334155', fontWeight: 600, fontSize: '0.86rem', cursor: 'pointer' }}
            >
              Cancel
            </button>

            <div style={{ display: 'flex', gap: '10px' }}>
              {step > 1 && (
                <button
                  type="button"
                  onClick={() => setStep((s) => s - 1)}
                  style={{ padding: '8px 16px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#ffffff', color: '#334155', fontWeight: 600, fontSize: '0.86rem', cursor: 'pointer' }}
                >
                  ← Back
                </button>
              )}
              {step < 4 ? (
                <button
                  key="next-btn"
                  type="button"
                  onClick={handleNext}
                  style={{ padding: '8px 18px', borderRadius: '8px', border: 'none', background: '#ea580c', color: '#ffffff', fontWeight: 600, fontSize: '0.86rem', cursor: 'pointer' }}
                >
                  Continue →
                </button>
              ) : (
                <button
                  key="submit-btn"
                  type="button"
                  onClick={handleSubmit}
                  disabled={isLoading}
                  style={{ padding: '8px 18px', borderRadius: '8px', border: 'none', background: '#ea580c', color: '#ffffff', fontWeight: 600, fontSize: '0.86rem', cursor: isLoading ? 'not-allowed' : 'pointer' }}
                >
                  {isLoading ? (initialDemand ? 'Saving…' : 'Creating…') : initialDemand ? 'Save Changes' : '✦ Create Demand'}
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
