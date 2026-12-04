import { useMemo, useState } from 'react';
import Link from '@shared/components/PortalLink';
import { Icon } from '@shared/components/Icon';
import { useGetPublishedJobsQuery, useGetDemandsQuery } from '@shared/services/api/recruitment';
import CareerApplicationForm from '../components/CareerApplicationForm';
import '../talentdemand.scss';

export default function CareersPage() {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [showOpenPositions, setShowOpenPositions] = useState(false);
  const [viewingJob, setViewingJob] = useState(null);
  const [applyingJob, setApplyingJob] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const { data: publishedJobs = [], isLoading, refetch } = useGetPublishedJobsQuery();
  const { data: demands = [] } = useGetDemandsQuery();
  const demandById = useMemo(() => {
    const map = new Map();
    if (Array.isArray(demands)) {
      for (const d of demands) map.set(Number(d.id), d);
    }
    return map;
  }, [demands]);

  const filteredJobs = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (applyingJob) {
    return (
      <div className="tg-page" style={{ padding: '24px' }}>
        <CareerApplicationForm
          job={applyingJob}
          onBack={() => setApplyingJob(null)}
          onSubmitted={(msg) => {
            setApplyingJob(null);
            setFeedback(msg);
            setTimeout(() => setFeedback(null), 5000);
            refetch();
          }}
        />
      </div>
    );
  }

  return (Array.isArray(publishedJobs) ? publishedJobs : []).filter((job) => {
      const skills = Array.isArray(job.skills) ? job.skills : [];
      const matchSearch =
        q === '' ||
        (job.jobTitle || '').toLowerCase().includes(q) ||
        (job.location || '').toLowerCase().includes(q) ||
        skills.some((s) => String(s).toLowerCase().includes(q));
      const matchType =
        typeFilter === 'All' ||
        String(job.employmentType || '').toLowerCase() === typeFilter.toLowerCase();
      return matchSearch && matchType;
    });
  }, [publishedJobs, search, typeFilter]);

  if (applyingJob) {
    return (
      <div className="tg-page" style={{ padding: '24px' }}>
        <CareerApplicationForm
          job={applyingJob}
          onBack={() => setApplyingJob(null)}
          onSubmitted={(msg) => {
            setApplyingJob(null);
            setFeedback(msg);
            setTimeout(() => setFeedback(null), 5000);
            refetch();
          }}
        />
      </div>
    );
  }

  return (
    <div className="talentdemand-container">
      {/* Hero Banner */}
      <section
        style={{
          borderRadius: '16px',
          padding: '48px 40px',
          background: 'linear-gradient(135deg, #f97316 0%, #a855f7 55%, #4f46e5 100%)',
          color: '#ffffff',
          marginBottom: '24px',
          boxShadow: '0 12px 30px rgba(79, 70, 229, 0.18)',
        }}
      >
        <div
          style={{
            fontSize: '12px',
            fontWeight: 700,
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            opacity: 0.9,
            marginBottom: '12px',
          }}
        >
          TALENTDEMAND · CAREERS
        </div>
        <h1
          style={{
            fontSize: 'clamp(1.75rem, 3vw, 2.5rem)',
            fontWeight: 800,
            lineHeight: 1.15,
            margin: '0 0 14px',
            maxWidth: '680px',
            color: '#ffffff',
          }}
        >
          Build the workforce operating system used by Fortune 500s.
        </h1>
        <p style={{ fontSize: '0.95rem', color: 'rgba(255, 255, 255, 0.92)', margin: '0 0 22px' }}>
          {publishedJobs.length === 1 ? '1 open position' : `${publishedJobs.length} open positions`} · Global engineering &amp; product teams
        </p>
        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setShowOpenPositions(true)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 20px',
              borderRadius: '10px',
              background: '#ffffff',
              color: '#0f172a',
              fontWeight: 700,
              fontSize: '0.9rem',
              border: 'none',
              cursor: 'pointer',
            }}
          >
            View Open Positions →
          </button>
          {/* <Link
            to="/talent-demand/jobs"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 18px',
              borderRadius: '10px',
              background: 'rgba(255,255,255,0.16)',
              color: '#ffffff',
              fontWeight: 600,
              fontSize: '0.9rem',
              textDecoration: 'none',
              border: '1px solid rgba(255,255,255,0.35)',
            }}
          >
            Manage Job Postings
          </Link> */}
        </div>
      </section>

      {/* Who We Are / Mission / Vision */}
      <section
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
          gap: '16px',
          marginBottom: '28px',
        }}
      >
        <div className="tg-panel" style={{ padding: '20px' }}>
          <div style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.06em', color: '#ea580c', marginBottom: '6px' }}>
            WHO WE ARE
          </div>
          <p style={{ margin: 0, fontSize: '0.9rem', color: '#475569', lineHeight: 1.55 }}>
            A global engineering organization connecting top talent with high-impact enterprise delivery teams.
          </p>
        </div>
        <div className="tg-panel" style={{ padding: '20px' }}>
          <div style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.06em', color: '#ea580c', marginBottom: '6px' }}>
            OUR MISSION
          </div>
          <p style={{ margin: 0, fontSize: '0.9rem', color: '#475569', lineHeight: 1.55 }}>
            Empower teams to match skills, accelerate hiring, and deliver mission-critical software at scale.
          </p>
        </div>
        <div className="tg-panel" style={{ padding: '20px' }}>
          <div style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.06em', color: '#ea580c', marginBottom: '6px' }}>
            OUR VISION
          </div>
          <p style={{ margin: 0, fontSize: '0.9rem', color: '#475569', lineHeight: 1.55 }}>
            Transparent, skill-first career mobility and seamless external hiring in one unified platform.
          </p>
        </div>
      </section>

      {feedback && (
        <div
          style={{
            padding: '12px 16px',
            background: '#ecfdf5',
            border: '1.5px solid #a7f3d0',
            borderRadius: '10px',
            color: '#065f46',
            fontSize: '0.88rem',
            fontWeight: 600,
            marginBottom: '16px',
          }}
        >
          ✓ {feedback}
        </div>
      )}

      {/* Open Positions */}
      {/* Why Build With Us */}
      <section className="tg-panel" style={{ padding: '24px', marginBottom: '20px' }}>
        <div style={{ marginBottom: '18px' }}>
          <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 700, color: '#0f172a' }}>Why Build With Us</h2>
          <p style={{ margin: '4px 0 0', fontSize: '0.86rem', color: '#64748b' }}>
            Designed for engineers who care about craft, autonomy, and measurable enterprise impact.
          </p>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '14px' }}>
          {[
            { icon: '✳', bg: '#fef3c7', color: '#b45309', title: 'Skill-First Mobility', desc: 'Transition across high-priority client accounts based on verified skills, not tenure.' },
            { icon: '🌐', bg: '#ede9fe', color: '#5b21b6', title: 'Global Hybrid Hubs', desc: 'Flexible hybrid and remote schedules across Chennai, Bengaluru, and North America.' },
            { icon: '🎓', bg: '#dcfce7', color: '#15803d', title: 'Upskilling Budget', desc: 'Annual cloud certification, conference, and AI tooling stipends for every engineer.' },
            { icon: '🛡', bg: '#fef3c7', color: '#b45309', title: 'Comprehensive Care', desc: 'Full family health coverage, wellness days, and transparent compensation bands.' },
          ].map((item) => (
            <div key={item.title} style={{ padding: '16px', borderRadius: '12px', border: '1px solid #e2e8f0', background: '#ffffff' }}>
              <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: item.bg, color: item.color, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.95rem', marginBottom: '10px' }}>
                {item.icon}
              </div>
              <div style={{ fontSize: '0.94rem', fontWeight: 700, color: '#0f172a', marginBottom: '6px' }}>{item.title}</div>
              <div style={{ fontSize: '0.82rem', color: '#64748b', lineHeight: 1.5 }}>{item.desc}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Transparent Hiring Process */}
      <section className="tg-panel" style={{ padding: '24px', marginBottom: '20px' }}>
        <div style={{ marginBottom: '18px' }}>
          <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 700, color: '#0f172a' }}>Transparent Hiring Process</h2>
          <p style={{ margin: '4px 0 0', fontSize: '0.86rem', color: '#64748b' }}>
            From application to offer in under 10 business days.
          </p>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '14px' }}>
          {[
            { step: 'STEP 1 · DAY 1', title: 'Quick Application', desc: 'Submit your resume and skill profile in under two minutes.' },
            { step: 'STEP 2 · DAY 3', title: 'Technical Screen', desc: 'Practical architecture and code walkthrough with a senior engineer.' },
            { step: 'STEP 3 · DAY 6', title: 'Delivery & Team Fit', desc: 'Meet the portfolio manager and product leads you will build with.' },
            { step: 'STEP 4 · DAY 9', title: 'Offer & Onboarding', desc: 'Clear role expectations, compensation details, and start date.' },
          ].map((s) => (
            <div key={s.step} style={{ padding: '16px', borderRadius: '12px', border: '1px solid #e2e8f0', background: '#ffffff' }}>
              <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#ea580c', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '6px' }}>
                {s.step}
              </div>
              <div style={{ fontSize: '0.94rem', fontWeight: 700, color: '#0f172a', marginBottom: '6px' }}>{s.title}</div>
              <div style={{ fontSize: '0.82rem', color: '#64748b', lineHeight: 1.5 }}>{s.desc}</div>
            </div>
          ))}
        </div>
      </section>

      {showOpenPositions && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: '#f8fafc',
            zIndex: 9980,
            overflowY: 'auto',
            padding: '32px 24px 64px',
          }}
        >
          <div style={{ maxWidth: '1120px', margin: '0 auto' }}>
            <button
              type="button"
              onClick={() => setShowOpenPositions(false)}
              style={{
                padding: '6px 14px',
                borderRadius: '999px',
                border: '1px solid #cbd5e1',
                background: '#ffffff',
                color: '#334155',
                fontSize: '0.84rem',
                fontWeight: 600,
                cursor: 'pointer',
                marginBottom: '20px',
              }}
            >
              ‹ Back to Careers
            </button>
            <section id="open-positions" className="tg-panel" style={{ padding: '24px' }}>
        <div className="tg-panel-header" style={{ flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <h2>Open Positions ({filteredJobs.length})</h2>
            <p>Live external job postings published from TalentDemand</p>
          </div>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '0 12px',
                height: '38px',
                minWidth: '260px',
                borderRadius: '8px',
                border: '1px solid var(--theme-border, #cbd5e1)',
                background: '#ffffff',
              }}
            >
              <span style={{ color: '#64748b', display: 'inline-flex', alignItems: 'center' }}>
                <Icon name="search" size={16} />
              </span>
              <input
                type="search"
                placeholder="Search title, location, skills..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{
                  border: 'none',
                  outline: 'none',
                  background: 'transparent',
                  width: '100%',
                  fontSize: '0.88rem',
                  color: '#0f172a',
                }}
              />
            </div>
            {['All', 'FullTime', 'Contract', 'PartTime'].map((t) => (
              <button
                key={t}
                type="button"
                className={`tg-filter-pill ${typeFilter === t ? 'active' : ''}`}
                onClick={() => setTypeFilter(t)}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        {isLoading ? (
          <div style={{ padding: '36px', textAlign: 'center', color: '#64748b' }}>
            Loading published job postings…
          </div>
        ) : filteredJobs.length === 0 ? (
          <div style={{ padding: '36px', textAlign: 'center', color: '#64748b' }}>
            No published job postings match your search right now.
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '16px' }}>
            {filteredJobs.map((job) => {
              const skills = Array.isArray(job.skills) ? job.skills : [];
              if (applyingJob) {
    return (
      <div className="tg-page" style={{ padding: '24px' }}>
        <CareerApplicationForm
          job={applyingJob}
          onBack={() => setApplyingJob(null)}
          onSubmitted={(msg) => {
            setApplyingJob(null);
            setFeedback(msg);
            setTimeout(() => setFeedback(null), 5000);
            refetch();
          }}
        />
      </div>
    );
  }

  return (
                <article
                  key={job.id}
                  style={{
                    padding: '20px',
                    borderRadius: '12px',
                    border: '1px solid var(--theme-border, #e2e8f0)',
                    background: '#ffffff',
                    boxShadow: '0 1px 3px rgba(15, 23, 42, 0.05)',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: '14px',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                      <strong style={{ fontSize: '1.02rem', color: '#0f172a' }}>{job.jobTitle}</strong>
                      <span className="tg-status-badge success">{job.employmentType || 'FullTime'}</span>
                    </div>
                    <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>
                      {job.location || 'Remote'} · Req D-{job.demandId}
                    </div>
                    {job.description && (
                      <p style={{ fontSize: '13px', color: '#475569', margin: '10px 0 0', lineHeight: 1.45 }}>
                        {job.description.length > 150 ? `${job.description.slice(0, 150)}…` : job.description}
                      </p>
                    )}
                  </div>

                  {skills.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                      {skills.slice(0, 6).map((sk) => (
                        <span key={sk} className="tg-skill-badge">
                          {sk}
                        </span>
                      ))}
                    </div>
                  )}

                  <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: '4px' }}>
                    <button
                      type="button"
                      className="tg-btn-primary"
                      style={{ background: '#ea580c', borderColor: '#ea580c', color: '#ffffff' }}
                      onClick={() => {
                        const matchedDemand = demandById.get(Number(job.demandId));
                        setViewingJob({
                          ...job,
                          skills: skills.length > 0 ? skills : matchedDemand?.skills || [],
                          experienceLevel: job.experienceLevel || matchedDemand?.experienceLevel,
                          department: job.department || matchedDemand?.departmentName || matchedDemand?.department,
                        });
                      }}
                    >
                      Apply Now →
                    </button>
                  </div>
                </article>
              );
            })}
            </div>
          )}
        </section>
          </div>
        </div>
      )}

      {viewingJob && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: '#f8fafc',
            color: '#0f172a',
            zIndex: 9990,
            overflowY: 'auto',
            padding: '32px 24px 64px',
          }}
        >
          <div style={{ maxWidth: '860px', margin: '0 auto', background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '32px', boxShadow: '0 4px 20px rgba(15, 23, 42, 0.05)' }}>
            <button
              type="button"
              onClick={() => setViewingJob(null)}
              style={{
                padding: '6px 14px',
                borderRadius: '999px',
                border: '1px solid #cbd5e1',
                background: '#ffffff',
                color: '#334155',
                fontSize: '0.84rem',
                fontWeight: 600,
                cursor: 'pointer',
                marginBottom: '24px',
              }}
            >
              ‹ Back
            </button>

            <div style={{ fontSize: '0.86rem', color: '#ea580c', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '6px' }}>
              {viewingJob.department || 'Engineering'} · {viewingJob.location || 'Remote'}
            </div>
            <h1 style={{ margin: '0 0 8px', fontSize: '2rem', fontWeight: 800, color: '#0f172a' }}>
              {viewingJob.jobTitle}
            </h1>
            <div style={{ fontSize: '0.9rem', color: '#64748b', marginBottom: '20px' }}>
              D-{viewingJob.demandId} · {viewingJob.employmentType || 'FullTime'}
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
                gap: '14px',
                padding: '16px',
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: '12px',
                marginBottom: '28px',
              }}
            >
              {[
                ['Location', viewingJob.location || 'Remote'],
                ['Experience', viewingJob.experienceLevel || viewingJob.experience || viewingJob.minExperience || viewingJob.demand?.experienceLevel || 'Not specified'],
                ['Created On', viewingJob.createdAt ? new Date(viewingJob.createdAt).toLocaleDateString() : '—'],
              ].map(([label, val]) => (
                <div key={label} style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                  <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    {label}
                  </span>
                  <span style={{ fontSize: '0.88rem', fontWeight: 600, color: '#0f172a' }}>
                    {val}
                  </span>
                </div>
              ))}
            </div>

            {(() => {
              const rawSkills =
                (Array.isArray(viewingJob.skills) && viewingJob.skills.length > 0 && viewingJob.skills) ||
                (Array.isArray(viewingJob.requiredSkills) && viewingJob.requiredSkills.length > 0 && viewingJob.requiredSkills) ||
                (Array.isArray(viewingJob.demand?.skills) && viewingJob.demand.skills.length > 0 && viewingJob.demand.skills) ||
                (typeof viewingJob.skillsCsv === 'string' && viewingJob.skillsCsv.split(',').map((s) => s.trim()).filter(Boolean)) ||
                [];
              const jobSkills = rawSkills
                .map((sk) => (typeof sk === 'string' ? sk : sk?.skillName || sk?.name || ''))
                .filter(Boolean);
              return (
                <div style={{ marginBottom: '28px', paddingBottom: '24px', borderBottom: '1px solid #e2e8f0' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '14px' }}>
                    <h2 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700, color: '#0f172a' }}>
                      Skills Required
                    </h2>
                    <span style={{ padding: '2px 8px', borderRadius: '999px', background: '#fff7ed', border: '1px solid #fed7aa', color: '#c2410c', fontSize: '0.75rem', fontWeight: 700 }}>
                      {jobSkills.length}
                    </span>
                  </div>
                  {jobSkills.length === 0 ? (
                    <span style={{ fontSize: '0.88rem', color: '#64748b' }}>No specific skills listed.</span>
                  ) : (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                      {jobSkills.map((sk) => (
                        <span
                          key={sk}
                          style={{
                            padding: '5px 12px',
                            borderRadius: '999px',
                            border: '1px solid #fed7aa',
                            background: '#fff7ed',
                            color: '#c2410c',
                            fontSize: '0.82rem',
                            fontWeight: 600,
                          }}
                        >
                          {sk}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}

            <div style={{ marginBottom: '28px', paddingBottom: '24px', borderBottom: '1px solid #e2e8f0' }}>
              <h2 style={{ margin: 0, marginBottom: '12px', fontSize: '1.1rem', fontWeight: 700, color: '#0f172a' }}>
                Job Description
              </h2>
              <p style={{ margin: 0, fontSize: '0.94rem', lineHeight: 1.7, color: '#334155', whiteSpace: 'pre-wrap' }}>
                {viewingJob.description || 'No description provided.'}
              </p>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="button"
                onClick={() =>
                  setApplyingJob({
                    rawId: viewingJob.demandId,
                    id: `D-${viewingJob.demandId}`,
                    title: viewingJob.jobTitle,
                    jobTitle: viewingJob.jobTitle,
                    skills: viewingJob.skills || [],
                    requiredSkills: viewingJob.skills || [],
                  })
                }
                style={{
                  padding: '11px 24px',
                  borderRadius: '10px',
                  border: 'none',
                  background: '#ea580c',
                  color: '#ffffff',
                  fontSize: '0.94rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Apply Now →
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
