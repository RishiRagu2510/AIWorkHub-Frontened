import { useState, useRef } from 'react';
import {
  useCreateCandidateMutation,
  useApplyCandidateMutation,
  useUploadCandidateResumeMutation,
} from '@shared/services/api/recruitment';

const initialEducation = () => ({
  degree: '',
  specialization: '',
  institution: '',
  percentage: '',
  startYear: '',
  endYear: '',
});

const initialExperience = () => ({
  company: '',
  designation: '',
  startDate: '',
  endDate: '',
  description: '',
});

const sectionCardStyle = {
  background: '#ffffff',
  border: '1px solid #e2e8f0',
  borderRadius: '12px',
  padding: '22px 24px',
  marginBottom: '18px',
};

const sectionTitleStyle = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  marginBottom: '16px',
  paddingLeft: '10px',
  borderLeft: '3px solid #ea580c',
};

const labelStyle = {
  display: 'block',
  fontSize: '12px',
  fontWeight: 600,
  color: '#334155',
  marginBottom: '6px',
};

const inputStyle = {
  width: '100%',
  padding: '9px 12px',
  borderRadius: '8px',
  border: '1px solid #cbd5e1',
  fontSize: '13.5px',
  color: '#0f172a',
  background: '#ffffff',
  boxSizing: 'border-box',
};

const grid2Style = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
  gap: '14px',
};

const grid3Style = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
  gap: '14px',
};

const addDashedBtnStyle = {
  width: '100%',
  padding: '10px 14px',
  borderRadius: '8px',
  border: '1px dashed #cbd5e1',
  background: '#f8fafc',
  color: '#475569',
  fontSize: '13px',
  fontWeight: 600,
  cursor: 'pointer',
};

export default function CareerApplicationForm({ job, onBack, onSubmitted }) {
  const fileInputRef = useRef(null);
  const [resumeFile, setResumeFile] = useState(null);
  const [dragActive, setDragActive] = useState(false);

  // Personal Details
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [dob, setDob] = useState('');
  const [gender, setGender] = useState('');
  const [isReferral, setIsReferral] = useState(false);

  // Address
  const [street1, setStreet1] = useState('');
  const [street2, setStreet2] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [country, setCountry] = useState('');
  const [zipCode, setZipCode] = useState('');

  // Career Snapshot
  const [totalExp, setTotalExp] = useState('');
  const [totalGap, setTotalGap] = useState('');
  const [noticePeriod, setNoticePeriod] = useState('');
  const [currentCtc, setCurrentCtc] = useState('');
  const [expectedCtc, setExpectedCtc] = useState('');
  const [willingToRelocate, setWillingToRelocate] = useState(false);

  // Skills
  const [skills, setSkills] = useState([]);
  const [skillInput, setSkillInput] = useState('');

  // Links, Experience, Education, Certifications, Notes
  const [links, setLinks] = useState([]);
  const [experiences, setExperiences] = useState([]);
  const [educations, setEducations] = useState([initialEducation()]);
  const [certifications, setCertifications] = useState([]);
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const [createCandidate] = useCreateCandidateMutation();
  const [applyToDemand] = useApplyCandidateMutation();
  const [uploadResume] = useUploadCandidateResumeMutation();

  const handleFileSelect = (file) => {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setError('Resume file must be under 10 MB.');
      return;
    }
    setError(null);
    setResumeFile(file);
  };

  const handleAddSkill = (e) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      const val = skillInput.trim().replace(/,$/, '');
      if (val && !skills.includes(val)) {
        setSkills([...skills, val]);
      }
      setSkillInput('');
    }
  };

  const clearPersonal = () => {
    setFirstName('');
    setLastName('');
    setEmail('');
    setPhone('');
    setDob('');
    setGender('');
    setIsReferral(false);
  };

  const resetForm = () => {
    setResumeFile(null);
    clearPersonal();
    setStreet1('');
    setStreet2('');
    setCity('');
    setStateName('');
    setCountry('');
    setZipCode('');
    setTotalExp('');
    setTotalGap('');
    setNoticePeriod('');
    setCurrentCtc('');
    setExpectedCtc('');
    setWillingToRelocate(false);
    setSkills([]);
    setSkillInput('');
    setLinks([]);
    setExperiences([]);
    setEducations([initialEducation()]);
    setCertifications([]);
    setNotes('');
    setError(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!firstName.trim() || !lastName.trim() || !email.trim()) {
      setError('Please fill in First Name, Last Name, and Email.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const candidateRes = await createCandidate({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        phone: phone.trim() || null,
        skills,
        experienceYears: totalExp ? Number(totalExp) : 0,
        currentCompany: experiences[0]?.company?.trim() || null,
        currentDesignation: experiences[0]?.designation?.trim() || null,
        source: 'CareersPortal',
        notes: [
          notes.trim(),
          city || stateName || country ? `Location: ${[city, stateName, country].filter(Boolean).join(', ')}` : '',
          noticePeriod ? `Notice Period: ${noticePeriod} days` : '',
          expectedCtc ? `Expected CTC: ${expectedCtc}` : '',
        ]
          .filter(Boolean)
          .join(' | ') || null,
      }).unwrap();

      const candidateId = candidateRes?.id || candidateRes?.candidateId;
      if (candidateId && resumeFile) {
        const formData = new FormData();
        formData.append('file', resumeFile);
        await uploadResume({ candidateId, formData }).unwrap();
      }

      if (candidateId && job?.demandId) {
        await applyToDemand({
          demandId: Number(job.demandId),
          candidateId: Number(candidateId),
          jobPostingId: job.id ? Number(job.id) : undefined,
        }).unwrap();
      }

      if (onSubmitted) {
        onSubmitted(`Application submitted for ${job.jobTitle}!`);
      }
    } catch (err) {
      setError(err?.data?.message || err?.message || 'Failed to submit application. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ maxWidth: '960px', margin: '0 auto', paddingBottom: '40px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '18px', gap: '12px', flexWrap: 'wrap' }}>
        <div>
          <button
            type="button"
            onClick={onBack}
            style={{
              background: 'none',
              border: 'none',
              color: '#ea580c',
              fontWeight: 600,
              fontSize: '13px',
              cursor: 'pointer',
              padding: 0,
              marginBottom: '6px',
            }}
          >
            ← Back to Open Positions
          </button>
          <h1 style={{ margin: 0, fontSize: '1.65rem', fontWeight: 800, color: '#0f172a' }}>{job.jobTitle}</h1>
          <div style={{ fontSize: '13px', color: '#64748b', marginTop: '4px' }}>
            {job.location || 'Remote'} · {job.employmentType || 'FullTime'} · Req D-{job.demandId}
          </div>
        </div>
      </div>

      {error && (
        <div
          style={{
            padding: '12px 16px',
            background: '#fef2f2',
            border: '1px solid #fecaca',
            borderRadius: '10px',
            color: '#991b1b',
            fontSize: '13px',
            fontWeight: 600,
            marginBottom: '16px',
          }}
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        {/* Autofill from Resume */}
        <section style={sectionCardStyle}>
          <h2 style={{ margin: '0 0 4px', fontSize: '1.05rem', fontWeight: 700, color: '#0f172a' }}>
            Apply — Autofill from Resume
          </h2>
          <p style={{ margin: '0 0 14px', fontSize: '13px', color: '#64748b' }}>
            Upload your resume and we&apos;ll attach it to your application.
          </p>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              handleFileSelect(e.dataTransfer.files?.[0]);
            }}
            onClick={() => fileInputRef.current?.click()}
            style={{
              border: `1.5px dashed ${dragActive ? '#ea580c' : '#cbd5e1'}`,
              borderRadius: '10px',
              padding: '28px 16px',
              textAlign: 'center',
              background: dragActive ? '#fff7ed' : '#f8fafc',
              cursor: 'pointer',
            }}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.doc,.docx,.txt"
              style={{ display: 'none' }}
              onChange={(e) => handleFileSelect(e.target.files?.[0])}
            />
            <div style={{ fontSize: '24px', marginBottom: '6px' }}>☁️</div>
            {resumeFile ? (
              <div style={{ fontSize: '13.5px', fontWeight: 600, color: '#0f172a' }}>
                ✓ {resumeFile.name} ({(resumeFile.size / 1024).toFixed(0)} KB)
              </div>
            ) : (
              <>
                <div style={{ fontSize: '13.5px', color: '#334155', fontWeight: 600 }}>
                  <span style={{ color: '#ea580c' }}>Upload your resume</span> or drag &amp; drop here
                </div>
                <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>
                  PDF, DOCX, TXT · max 10 MB · Optional
                </div>
              </>
            )}
          </div>
        </section>

        {/* Personal Details */}
        <section style={sectionCardStyle}>
          <div style={sectionTitleStyle}>
            <strong style={{ fontSize: '14.5px', color: '#0f172a' }}>Personal Details</strong>
            <button
              type="button"
              onClick={clearPersonal}
              style={{
                padding: '4px 10px',
                fontSize: '12px',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                background: '#ffffff',
                color: '#475569',
                cursor: 'pointer',
              }}
            >
              Clear section
            </button>
          </div>
          <div style={grid2Style}>
            <div>
              <label style={labelStyle}>First Name *</label>
              <input style={inputStyle} placeholder="Enter your First Name" value={firstName} onChange={(e) => setFirstName(e.target.value)} required />
            </div>
            <div>
              <label style={labelStyle}>Last Name *</label>
              <input style={inputStyle} placeholder="Enter your Last Name" value={lastName} onChange={(e) => setLastName(e.target.value)} required />
            </div>
            <div>
              <label style={labelStyle}>Email *</label>
              <input type="email" style={inputStyle} placeholder="Enter your Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div>
              <label style={labelStyle}>Phone Number</label>
              <input style={inputStyle} placeholder="Enter your Phone Number" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
            <div>
              <label style={labelStyle}>Date of Birth</label>
              <input type="date" style={inputStyle} value={dob} onChange={(e) => setDob(e.target.value)} />
            </div>
            <div>
              <label style={labelStyle}>Gender</label>
              <select style={inputStyle} value={gender} onChange={(e) => setGender(e.target.value)}>
                <option value="">Select gender</option>
                <option value="Female">Female</option>
                <option value="Male">Male</option>
                <option value="Non-binary">Non-binary</option>
                <option value="Prefer not to say">Prefer not to say</option>
              </select>
            </div>
          </div>
          <div style={{ marginTop: '14px', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <input
              id="referral-toggle"
              type="checkbox"
              checked={isReferral}
              onChange={(e) => setIsReferral(e.target.checked)}
            />
            <label htmlFor="referral-toggle" style={{ fontSize: '13px', color: '#334155', cursor: 'pointer' }}>
              Referral application ({isReferral ? 'Yes' : 'No'})
            </label>
          </div>
        </section>

        {/* Address */}
        <section style={sectionCardStyle}>
          <div style={sectionTitleStyle}>
            <strong style={{ fontSize: '14.5px', color: '#0f172a' }}>Address</strong>
          </div>
          <div style={grid2Style}>
            <div>
              <label style={labelStyle}>Street Line 1</label>
              <input style={inputStyle} placeholder="Enter your Street Line 1" value={street1} onChange={(e) => setStreet1(e.target.value)} />
            </div>
            <div>
              <label style={labelStyle}>Street Line 2</label>
              <input style={inputStyle} placeholder="Enter your Street Line 2" value={street2} onChange={(e) => setStreet2(e.target.value)} />
            </div>
            <div>
              <label style={labelStyle}>City</label>
              <input style={inputStyle} placeholder="Enter your City" value={city} onChange={(e) => setCity(e.target.value)} />
            </div>
            <div>
              <label style={labelStyle}>State</label>
              <input style={inputStyle} placeholder="Enter your State" value={stateName} onChange={(e) => setStateName(e.target.value)} />
            </div>
            <div>
              <label style={labelStyle}>Country</label>
              <input style={inputStyle} placeholder="Enter your Country" value={country} onChange={(e) => setCountry(e.target.value)} />
            </div>
            <div>
              <label style={labelStyle}>ZIP / Postal Code</label>
              <input style={inputStyle} placeholder="Enter your ZIP / Postal Code" value={zipCode} onChange={(e) => setZipCode(e.target.value)} />
            </div>
          </div>
        </section>

        {/* Career Snapshot */}
        <section style={sectionCardStyle}>
          <div style={sectionTitleStyle}>
            <strong style={{ fontSize: '14.5px', color: '#0f172a' }}>Career Snapshot</strong>
          </div>
          <div style={grid3Style}>
            <div>
              <label style={labelStyle}>Total Experience (yrs)</label>
              <input type="number" min="0" step="0.5" style={inputStyle} placeholder="Enter your Total Experience (yrs)" value={totalExp} onChange={(e) => setTotalExp(e.target.value)} />
            </div>
            <div>
              <label style={labelStyle}>Total Gap (yrs)</label>
              <input type="number" min="0" step="0.5" style={inputStyle} placeholder="Enter your Total Gap (yrs)" value={totalGap} onChange={(e) => setTotalGap(e.target.value)} />
            </div>
            <div>
              <label style={labelStyle}>Notice Period (days)</label>
              <input type="number" min="0" style={inputStyle} placeholder="Enter your Notice Period (days)" value={noticePeriod} onChange={(e) => setNoticePeriod(e.target.value)} />
            </div>
            <div>
              <label style={labelStyle}>Current CTC ($ p.a.)</label>
              <input style={inputStyle} placeholder="Enter your Current CTC ($ p.a.)" value={currentCtc} onChange={(e) => setCurrentCtc(e.target.value)} />
            </div>
            <div>
              <label style={labelStyle}>Expected CTC ($ p.a.)</label>
              <input style={inputStyle} placeholder="Enter your Expected CTC ($ p.a.)" value={expectedCtc} onChange={(e) => setExpectedCtc(e.target.value)} />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', paddingTop: '22px' }}>
              <input
                id="relocate-toggle"
                type="checkbox"
                checked={willingToRelocate}
                onChange={(e) => setWillingToRelocate(e.target.checked)}
              />
              <label htmlFor="relocate-toggle" style={{ fontSize: '13px', color: '#334155', cursor: 'pointer' }}>
                Willing to Relocate ({willingToRelocate ? 'Yes' : 'No'})
              </label>
            </div>
          </div>
        </section>

        {/* Skills */}
        <section style={sectionCardStyle}>
          <div style={sectionTitleStyle}>
            <strong style={{ fontSize: '14.5px', color: '#0f172a' }}>Skills</strong>
          </div>
          <label style={labelStyle}>Add Skills</label>
          <input
            style={inputStyle}
            placeholder="Type a skill, press enter..."
            value={skillInput}
            onChange={(e) => setSkillInput(e.target.value)}
            onKeyDown={handleAddSkill}
          />
          <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '6px' }}>
            Press Enter or comma after each skill
          </div>
          {skills.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '10px' }}>
              {skills.map((sk) => (
                <span key={sk} className="tg-skill-badge" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  {sk}
                  <button
                    type="button"
                    onClick={() => setSkills(skills.filter((s) => s !== sk))}
                    style={{ border: 'none', background: 'none', cursor: 'pointer', padding: 0, color: '#64748b', fontWeight: 700 }}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}
        </section>

        {/* Social & Portfolio Links */}
        <section style={sectionCardStyle}>
          <div style={sectionTitleStyle}>
            <strong style={{ fontSize: '14.5px', color: '#0f172a' }}>Social &amp; Portfolio Links</strong>
          </div>
          {links.map((lnk, idx) => (
            <div key={idx} style={{ display: 'flex', gap: '10px', marginBottom: '10px' }}>
              <input
                style={inputStyle}
                placeholder="https://linkedin.com/in/... or GitHub / Portfolio URL"
                value={lnk}
                onChange={(e) => setLinks(links.map((v, i) => (i === idx ? e.target.value : v)))}
              />
              <button
                type="button"
                onClick={() => setLinks(links.filter((_, i) => i !== idx))}
                style={{ padding: '0 12px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer' }}
              >
                ×
              </button>
            </div>
          ))}
          <button type="button" style={addDashedBtnStyle} onClick={() => setLinks([...links, ''])}>
            + Add Link
          </button>
        </section>

        {/* Work Experience */}
        <section style={sectionCardStyle}>
          <div style={sectionTitleStyle}>
            <strong style={{ fontSize: '14.5px', color: '#0f172a' }}>Work Experience</strong>
          </div>
          {experiences.map((exp, idx) => (
            <div key={idx} style={{ padding: '14px', borderRadius: '8px', border: '1px solid #e2e8f0', marginBottom: '12px', background: '#f8fafc' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                <strong style={{ fontSize: '13px', color: '#0f172a' }}>Experience {idx + 1}</strong>
                <button
                  type="button"
                  onClick={() => setExperiences(experiences.filter((_, i) => i !== idx))}
                  style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#64748b', fontWeight: 700 }}
                >
                  ×
                </button>
              </div>
              <div style={grid2Style}>
                <input
                  style={inputStyle}
                  placeholder="Company Name"
                  value={exp.company}
                  onChange={(e) => setExperiences(experiences.map((v, i) => (i === idx ? { ...v, company: e.target.value } : v)))}
                />
                <input
                  style={inputStyle}
                  placeholder="Designation / Role"
                  value={exp.designation}
                  onChange={(e) => setExperiences(experiences.map((v, i) => (i === idx ? { ...v, designation: e.target.value } : v)))}
                />
              </div>
            </div>
          ))}
          <button type="button" style={addDashedBtnStyle} onClick={() => setExperiences([...experiences, initialExperience()])}>
            + Add Experience
          </button>
        </section>

        {/* Education */}
        <section style={sectionCardStyle}>
          <div style={sectionTitleStyle}>
            <strong style={{ fontSize: '14.5px', color: '#0f172a' }}>Education</strong>
          </div>
          {educations.map((edu, idx) => (
            <div key={idx} style={{ padding: '16px', borderRadius: '8px', border: '1px solid #e2e8f0', marginBottom: '12px', background: '#f8fafc' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                <strong style={{ fontSize: '13px', color: '#0f172a' }}>Education {idx + 1}</strong>
                {educations.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setEducations(educations.filter((_, i) => i !== idx))}
                    style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#64748b', fontWeight: 700 }}
                  >
                    ×
                  </button>
                )}
              </div>
              <div style={grid2Style}>
                <div>
                  <label style={labelStyle}>Degree</label>
                  <input style={inputStyle} placeholder="Enter your Degree" value={edu.degree} onChange={(e) => setEducations(educations.map((v, i) => (i === idx ? { ...v, degree: e.target.value } : v)))} />
                </div>
                <div>
                  <label style={labelStyle}>Specialization</label>
                  <input style={inputStyle} placeholder="Enter your Specialization" value={edu.specialization} onChange={(e) => setEducations(educations.map((v, i) => (i === idx ? { ...v, specialization: e.target.value } : v)))} />
                </div>
                <div>
                  <label style={labelStyle}>Institution Name</label>
                  <input style={inputStyle} placeholder="Enter your Institution Name" value={edu.institution} onChange={(e) => setEducations(educations.map((v, i) => (i === idx ? { ...v, institution: e.target.value } : v)))} />
                </div>
                <div>
                  <label style={labelStyle}>Percentage / CGPA</label>
                  <input style={inputStyle} placeholder="Enter your Percentage / CGPA" value={edu.percentage} onChange={(e) => setEducations(educations.map((v, i) => (i === idx ? { ...v, percentage: e.target.value } : v)))} />
                </div>
                <div>
                  <label style={labelStyle}>Start Year</label>
                  <input style={inputStyle} placeholder="Enter your Start Year" value={edu.startYear} onChange={(e) => setEducations(educations.map((v, i) => (i === idx ? { ...v, startYear: e.target.value } : v)))} />
                </div>
                <div>
                  <label style={labelStyle}>End Year</label>
                  <input style={inputStyle} placeholder="Enter your End Year" value={edu.endYear} onChange={(e) => setEducations(educations.map((v, i) => (i === idx ? { ...v, endYear: e.target.value } : v)))} />
                </div>
              </div>
            </div>
          ))}
          <button type="button" style={addDashedBtnStyle} onClick={() => setEducations([...educations, initialEducation()])}>
            + Add Education
          </button>
        </section>

        {/* Certifications */}
        <section style={sectionCardStyle}>
          <div style={sectionTitleStyle}>
            <strong style={{ fontSize: '14.5px', color: '#0f172a' }}>Certifications</strong>
          </div>
          {certifications.map((cert, idx) => (
            <div key={idx} style={{ display: 'flex', gap: '10px', marginBottom: '10px' }}>
              <input
                style={inputStyle}
                placeholder="Certification Name (e.g. AWS Solutions Architect)"
                value={cert}
                onChange={(e) => setCertifications(certifications.map((v, i) => (i === idx ? e.target.value : v)))}
              />
              <button
                type="button"
                onClick={() => setCertifications(certifications.filter((_, i) => i !== idx))}
                style={{ padding: '0 12px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer' }}
              >
                ×
              </button>
            </div>
          ))}
          <button
            type="button"
            style={addDashedBtnStyle}
            disabled={certifications.length >= 5}
            onClick={() => setCertifications([...certifications, ''])}
          >
            + Add Certification
          </button>
          <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '6px' }}>
            {certifications.length} / 5 certifications
          </div>
        </section>

        {/* Additional Notes */}
        <section style={sectionCardStyle}>
          <div style={sectionTitleStyle}>
            <strong style={{ fontSize: '14.5px', color: '#0f172a' }}>Additional Notes</strong>
          </div>
          <label style={labelStyle}>Anything else you&apos;d like us to know?</label>
          <textarea
            rows={4}
            maxLength={1000}
            style={{ ...inputStyle, resize: 'vertical' }}
            placeholder="Cover letter, special circumstances, preferred work mode, etc."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
          <div style={{ textAlign: 'right', fontSize: '11.5px', color: '#64748b', marginTop: '4px' }}>
            {notes.length} / 1000
          </div>
        </section>

        {/* Footer Actions */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', paddingTop: '8px' }}>
          <button
            type="button"
            onClick={resetForm}
            className="tg-btn-outline"
            style={{ padding: '10px 18px', fontSize: '13.5px' }}
          >
            Reset Form
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="tg-btn-primary"
            style={{
              padding: '10px 22px',
              fontSize: '13.5px',
              background: '#ea580c',
              borderColor: '#ea580c',
              color: '#ffffff',
            }}
          >
            {submitting ? 'Submitting…' : 'Submit Application →'}
          </button>
        </div>
      </form>
    </div>
  );
}
