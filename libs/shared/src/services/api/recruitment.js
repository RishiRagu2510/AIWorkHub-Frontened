import { api } from './api';

export const recruitmentApi = api.enhanceEndpoints({ addTagTypes: ['Demands', 'RecruitmentAnalytics', 'Jobs', 'Candidates', 'Applications', 'Bench', 'Interviews', 'Offers', 'Workforce'] }).injectEndpoints({
  endpoints: (b) => ({
    getRecruitmentOverview: b.query({
      query: () => ({ path: '/api/v1/Analytics/overview' }),
      providesTags: ['RecruitmentAnalytics'],
    }),
    getPublishedJobs: b.query({
      query: () => ({ path: '/api/v1/Jobs' }),
      providesTags: ['Jobs'],
    }),
    getJobPostingById: b.query({
      query: (id) => ({ path: `/api/v1/Jobs/${encodeURIComponent(id)}` }),
      providesTags: (result, error, id) => [{ type: 'Jobs', id }],
    }),
    createJobPosting: b.mutation({
      query: (body) => ({
        path: '/api/v1/Jobs',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Jobs', 'Demands', 'RecruitmentAnalytics'],
    }),
    publishJobPosting: b.mutation({
      query: (id) => ({
        path: `/api/v1/Jobs/${encodeURIComponent(id)}/publish`,
        method: 'POST',
      }),
      invalidatesTags: ['Jobs', 'RecruitmentAnalytics'],
    }),
    getCandidates: b.query({
      query: (params) => ({ path: '/api/v1/Candidates', params }),
      providesTags: ['Candidates'],
    }),
    uploadCandidateResume: b.mutation({
      query: (file) => {
        const body = new FormData();
        body.append('file', file);
        return {
          path: '/api/v1/Candidates/resume',
          method: 'POST',
          body,
        };
      },
    }),
    createCandidate: b.mutation({
      query: (body) => ({
        path: '/api/v1/Candidates',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Candidates', 'RecruitmentAnalytics'],
    }),
    applyCandidate: b.mutation({
      query: (body) => ({
        path: '/api/v1/Applications',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Applications', 'RecruitmentAnalytics'],
    }),
    getApplicationsByDemand: b.query({
      query: (demandId) => ({ path: `/api/v1/Applications/demand/${encodeURIComponent(demandId)}` }),
      providesTags: ['Applications'],
    }),
    getAllApplications: b.query({
      async queryFn(demandIds = [], _, __, baseQuery) {
        if (!Array.isArray(demandIds) || demandIds.length === 0) return { data: [] };
        const responses = await Promise.all(
          demandIds.map((id) => baseQuery({ path: `/api/v1/Applications/demand/${encodeURIComponent(id)}` }))
        );
        const firstError = responses.find((r) => r.error)?.error;
        const merged = [];
        for (const r of responses) {
          if (Array.isArray(r.data)) merged.push(...r.data);
        }
        return merged.length > 0 || !firstError ? { data: merged } : { error: firstError };
      },
      providesTags: ['Applications'],
    }),
    advanceApplicationStage: b.mutation({
      query: ({ id, nextStage, notes }) => ({
        path: `/api/v1/Applications/${encodeURIComponent(id)}/advance`,
        method: 'POST',
        body: { nextStage, notes },
      }),
      invalidatesTags: ['Applications', 'RecruitmentAnalytics'],
    }),
    rejectApplication: b.mutation({
      query: ({ id, reason }) => ({
        path: `/api/v1/Applications/${encodeURIComponent(id)}/reject`,
        method: 'POST',
        body: { reason },
      }),
      invalidatesTags: ['Applications', 'RecruitmentAnalytics'],
    }),
    scheduleInterview: b.mutation({
      query: (body) => ({
        path: '/api/v1/Interviews/schedule',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Interviews', 'RecruitmentAnalytics', 'Applications'],
    }),
    getInterviewsByApplication: b.query({
      query: (applicationId) => ({
        path: `/api/v1/Interviews/application/${encodeURIComponent(applicationId)}`,
      }),
      providesTags: ['Interviews'],
    }),
    getInterviewsByApplications: b.query({
      async queryFn(applicationIds = [], _, __, baseQuery) {
        if (!Array.isArray(applicationIds) || applicationIds.length === 0) return { data: [] };
        const responses = await Promise.all(
          applicationIds.map((id) =>
            baseQuery({ path: `/api/v1/Interviews/application/${encodeURIComponent(id)}` })
          )
        );
        const firstError = responses.find((r) => r.error)?.error;
        const merged = [];
        responses.forEach((r, idx) => {
          const appId = applicationIds[idx];
          if (Array.isArray(r.data)) {
            for (const item of r.data) {
              merged.push({ ...item, applicationId: item.applicationId ?? appId });
            }
          }
        });
        return merged.length > 0 || !firstError ? { data: merged } : { error: firstError };
      },
      providesTags: ['Interviews'],
    }),
    submitScorecard: b.mutation({
      query: ({ id, ...body }) => ({
        path: `/api/v1/Interviews/${encodeURIComponent(id)}/scorecard`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Interviews'],
    }),
    getOfferByApplication: b.query({
      query: (applicationId) => ({
        path: `/api/v1/Offers/application/${encodeURIComponent(applicationId)}`,
      }),
      providesTags: (result, error, applicationId) => [{ type: 'Offers', id: applicationId }],
    }),
    createOffer: b.mutation({
      query: (body) => ({
        path: '/api/v1/Offers',
        method: 'POST',
        body,
      }),
      invalidatesTags: (result, error, { applicationId }) => [
        { type: 'Offers', id: applicationId },
        'Applications',
        'Demands',
        'RecruitmentAnalytics',
      ],
    }),
    sendOffer: b.mutation({
      query: ({ id, docuSignEnvelopeId }) => ({
        path: `/api/v1/Offers/${encodeURIComponent(id)}/send`,
        method: 'POST',
        body: { docuSignEnvelopeId: docuSignEnvelopeId || null },
      }),
      invalidatesTags: ['Offers'],
    }),
    acceptOffer: b.mutation({
      query: (id) => ({
        path: `/api/v1/Offers/${encodeURIComponent(id)}/accept`,
        method: 'POST',
      }),
      invalidatesTags: ['Offers', 'Applications', 'Demands', 'RecruitmentAnalytics', 'Workforce'],
    }),
    rejectOffer: b.mutation({
      query: ({ id, reason }) => ({
        path: `/api/v1/Offers/${encodeURIComponent(id)}/reject`,
        method: 'POST',
        body: { reason },
      }),
      invalidatesTags: ['Offers', 'Applications'],
    }),
    searchBench: b.mutation({
      query: (body) => ({
        path: '/api/v1/Bench/search',
        method: 'POST',
        body,
      }),
    }),
    nominateBenchCandidate: b.mutation({
      query: (body) => ({
        path: '/api/v1/Bench/nominate',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Demands', 'RecruitmentAnalytics', 'Bench'],
    }),
    getBenchNominationsByDemand: b.query({
      query: (demandId) => ({
        path: `/api/v1/Bench/nominations/demand/${encodeURIComponent(demandId)}`,
      }),
      providesTags: ['Bench'],
    }),
    reviewBenchNomination: b.mutation({
      query: ({ id, accept, notes }) => ({
        path: `/api/v1/Bench/nominations/${encodeURIComponent(id)}/review`,
        method: 'POST',
        body: { accept, notes },
      }),
      invalidatesTags: ['Bench', 'Demands', 'RecruitmentAnalytics', 'Workforce'],
    }),
    getWorkforceOverview: b.query({
      query: () => ({ path: '/api/v1/Bench/workforce' }),
      providesTags: ['Workforce', 'Demands'],
    }),
    getSkillsHeatmap: b.query({
      query: () => ({ path: '/api/v1/Bench/skills-heatmap' }),
      providesTags: ['Workforce', 'Demands'],
    }),
    getDemands: b.query({
      query: (params) => ({
        path: '/api/v1/Demands',
        params,
      }),
      providesTags: (result) =>
        result
          ? [...result.map(({ id }) => ({ type: 'Demands', id })), { type: 'Demands', id: 'LIST' }]
          : [{ type: 'Demands', id: 'LIST' }],
    }),
    getDemandById: b.query({
      query: (id) => ({ path: `/api/v1/Demands/${encodeURIComponent(id)}` }),
      providesTags: (result, error, id) => [{ type: 'Demands', id }],
    }),
    createDemand: b.mutation({
      query: (body) => ({
        path: '/api/v1/Demands',
        method: 'POST',
        body,
      }),
      invalidatesTags: [{ type: 'Demands', id: 'LIST' }],
    }),
    updateDemand: b.mutation({
      query: ({ id, ...body }) => ({
        path: `/api/v1/Demands/${encodeURIComponent(id)}`,
        method: 'PUT',
        body,
      }),
      invalidatesTags: (result, error, { id }) => [{ type: 'Demands', id }, { type: 'Demands', id: 'LIST' }],
    }),
    submitDemand: b.mutation({
      query: (id) => ({
        path: `/api/v1/Demands/${encodeURIComponent(id)}/submit`,
        method: 'POST',
      }),
      invalidatesTags: (result, error, id) => [{ type: 'Demands', id }, { type: 'Demands', id: 'LIST' }],
    }),
    approveDemand: b.mutation({
      query: ({ id, notes }) => ({
        path: `/api/v1/Demands/${encodeURIComponent(id)}/approve`,
        method: 'POST',
        body: { notes },
      }),
      invalidatesTags: (result, error, { id }) => [{ type: 'Demands', id }, { type: 'Demands', id: 'LIST' }, 'RecruitmentAnalytics'],
    }),
    openDemandExternal: b.mutation({
      query: (id) => ({
        path: `/api/v1/Demands/${encodeURIComponent(id)}/open-external`,
        method: 'POST',
      }),
      invalidatesTags: (result, error, id) => [{ type: 'Demands', id }, { type: 'Demands', id: 'LIST' }, 'RecruitmentAnalytics'],
    }),
    deleteDemand: b.mutation({
      query: (id) => ({
        path: `/api/v1/Demands/${encodeURIComponent(id)}`,
        method: 'DELETE',
      }),
      invalidatesTags: (result, error, id) => [{ type: 'Demands', id }, { type: 'Demands', id: 'LIST' }, 'RecruitmentAnalytics'],
    }),
  }),
});

export const {
  useGetRecruitmentOverviewQuery,
  useGetPublishedJobsQuery,
  useGetJobPostingByIdQuery,
  useCreateJobPostingMutation,
  usePublishJobPostingMutation,
  useGetCandidatesQuery,
  useUploadCandidateResumeMutation,
  useCreateCandidateMutation,
  useApplyCandidateMutation,
  useGetApplicationsByDemandQuery,
  useGetAllApplicationsQuery,
  useAdvanceApplicationStageMutation,
  useRejectApplicationMutation,
  useScheduleInterviewMutation,
  useGetInterviewsByApplicationQuery,
  useGetInterviewsByApplicationsQuery,
  useSubmitScorecardMutation,
  useGetOfferByApplicationQuery,
  useCreateOfferMutation,
  useSendOfferMutation,
  useAcceptOfferMutation,
  useRejectOfferMutation,
  useSearchBenchMutation,
  useNominateBenchCandidateMutation,
  useGetBenchNominationsByDemandQuery,
  useReviewBenchNominationMutation,
  useGetWorkforceOverviewQuery,
  useGetSkillsHeatmapQuery,
  useGetDemandsQuery,
  useGetDemandByIdQuery,
  useCreateDemandMutation,
  useUpdateDemandMutation,
  useSubmitDemandMutation,
  useApproveDemandMutation,
  useOpenDemandExternalMutation,
  useDeleteDemandMutation,
} = recruitmentApi;
