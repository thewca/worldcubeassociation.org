import I18n from '../../lib/i18n';
import { PANEL_PAGES } from '../../lib/wca-data.js.erb';
import {
  countryBandsUrl,
  subordinateDelegateClaimsUrl,
  subordinateUpcomingCompetitionsUrl,
  generateDbTokenUrl,
  sanityCheckResultsUrl,
  serverStatusPageUrl,
  mergeProfilesUrl,
} from '../../lib/requests/routes.js.erb';
import EditPersonPage from './pages/EditPersonPage';
import BannedCompetitorsPage from './pages/BannedCompetitorsPage';
import GroupsManagerAdmin from './pages/GroupsManagerAdmin';
import Translators from './pages/Translators';
import DuesExport from './pages/DuesExport';
import DelegateProbations from '../DelegateProbations';
import XeroUsers from './pages/XeroUsers';
import DuesRedirect from './pages/DuesRedirect';
import DelegateForms from './pages/DelegateForms';
import Regions from './pages/Regions';
import LeaderForms from './pages/LeaderForms';
import GroupsManager from './pages/GroupsManager';
import ImportantLinks from './pages/ImportantLinks';
import SeniorDelegatesList from './pages/SeniorDelegatesList';
import LeadersAdminPage from './pages/LeadersAdminPage';
import BoardEditorPage from './pages/BoardEditorPage';
import OfficersEditor from './pages/OfficersEditor';
import RegionsAdmin from './pages/RegionsAdmin';
import RegionManager from './pages/RegionManager';
import DownloadVoters from './pages/DownloadVoters';
import ApprovePictures from './pages/ApprovePictures';
import EditPersonRequestsPage from './pages/EditPersonRequestsPage';
import AnonymizationScriptPage from './pages/AnonymizationScriptPage';
import CreateNewcomersPage from './pages/CreateNewcomersPage';
import RunValidatorsForm from './pages/RunValidatorsPage/RunValidatorsForm';
import ComputeAuxiliaryDataPage from './pages/ComputeAuxiliaryDataPage';
import GenerateDataExportsPage from './pages/GenerateDataExportsPage';
import CheckRecordsPage from './pages/CheckRecordsPage';
import FixResultsPage from './pages/FixResultsPage';
import MergeUsersPage from './pages/MergeUsersPage';
import HelpfulQueriesPage from './pages/HelpfulQueriesPage';
import PostingDashboard from './pages/PostingDashboard';
import LeadOrganizerRegions from './pages/LeadOrganizerRegions';

export default {
  [PANEL_PAGES.postingDashboard]: {
    get name() { return I18n.t('panel.pages.posting_dashboard'); },
    component: PostingDashboard,
  },
  [PANEL_PAGES.editPerson]: {
    get name() { return I18n.t('panel.pages.edit_person'); },
    component: EditPersonPage,
  },
  [PANEL_PAGES.regionsManager]: {
    get name() { return I18n.t('panel.pages.regions_manager'); },
    component: RegionManager,
  },
  [PANEL_PAGES.groupsManagerAdmin]: {
    get name() { return I18n.t('panel.pages.groups_manager_admin'); },
    component: GroupsManagerAdmin,
  },
  [PANEL_PAGES.bannedCompetitors]: {
    get name() { return I18n.t('panel.pages.banned_competitors'); },
    component: BannedCompetitorsPage,
  },
  [PANEL_PAGES.translators]: {
    get name() { return I18n.t('panel.pages.translators'); },
    component: Translators,
  },
  [PANEL_PAGES.duesExport]: {
    get name() { return I18n.t('panel.pages.dues_export'); },
    component: DuesExport,
  },
  [PANEL_PAGES.countryBands]: {
    get name() { return I18n.t('panel.pages.country_bands'); },
    link: countryBandsUrl,
  },
  [PANEL_PAGES.delegateProbations]: {
    get name() { return I18n.t('panel.pages.delegate_probations'); },
    component: DelegateProbations,
  },
  [PANEL_PAGES.xeroUsers]: {
    get name() { return I18n.t('panel.pages.xero_users'); },
    component: XeroUsers,
  },
  [PANEL_PAGES.duesRedirect]: {
    get name() { return I18n.t('panel.pages.dues_redirect'); },
    component: DuesRedirect,
  },
  [PANEL_PAGES.delegateForms]: {
    get name() { return I18n.t('panel.pages.delegate_forms'); },
    component: DelegateForms,
  },
  [PANEL_PAGES.regions]: {
    get name() { return I18n.t('panel.pages.regions'); },
    component: Regions,
  },
  [PANEL_PAGES.subordinateDelegateClaims]: {
    get name() { return I18n.t('panel.pages.subordinate_delegate_claims'); },
    link: subordinateDelegateClaimsUrl,
  },
  [PANEL_PAGES.subordinateUpcomingCompetitions]: {
    get name() { return I18n.t('panel.pages.subordinate_upcoming_competitions'); },
    link: subordinateUpcomingCompetitionsUrl,
  },
  [PANEL_PAGES.leaderForms]: {
    get name() { return I18n.t('panel.pages.leader_forms'); },
    component: LeaderForms,
  },
  [PANEL_PAGES.groupsManager]: {
    get name() { return I18n.t('panel.pages.groups_manager'); },
    component: GroupsManager,
  },
  [PANEL_PAGES.importantLinks]: {
    get name() { return I18n.t('panel.pages.important_links'); },
    component: ImportantLinks,
  },
  [PANEL_PAGES.seniorDelegatesList]: {
    get name() { return I18n.t('panel.pages.senior_delegates_list'); },
    component: SeniorDelegatesList,
  },
  [PANEL_PAGES.leadersAdmin]: {
    get name() { return I18n.t('panel.pages.leaders_admin'); },
    component: LeadersAdminPage,
  },
  [PANEL_PAGES.boardEditor]: {
    get name() { return I18n.t('panel.pages.board_editor'); },
    component: BoardEditorPage,
  },
  [PANEL_PAGES.officersEditor]: {
    get name() { return I18n.t('panel.pages.officers_editor'); },
    component: OfficersEditor,
  },
  [PANEL_PAGES.regionsAdmin]: {
    get name() { return I18n.t('panel.pages.regions_admin'); },
    component: RegionsAdmin,
  },
  [PANEL_PAGES.downloadVoters]: {
    get name() { return I18n.t('panel.pages.download_voters'); },
    component: DownloadVoters,
  },
  [PANEL_PAGES.generateDbToken]: {
    get name() { return I18n.t('panel.pages.generate_db_token'); },
    link: generateDbTokenUrl,
  },
  [PANEL_PAGES.sanityCheckResults]: {
    get name() { return I18n.t('panel.pages.sanity_check_results'); },
    link: sanityCheckResultsUrl,
  },
  [PANEL_PAGES.approveAvatars]: {
    get name() { return I18n.t('panel.pages.approve_avatars'); },
    component: ApprovePictures,
  },
  [PANEL_PAGES.editPersonRequests]: {
    get name() { return I18n.t('panel.pages.edit_person_requests'); },
    component: EditPersonRequestsPage,
  },
  [PANEL_PAGES.anonymizationScript]: {
    get name() { return I18n.t('panel.pages.anonymization_script'); },
    component: AnonymizationScriptPage,
  },
  [PANEL_PAGES.serverStatus]: {
    get name() { return I18n.t('panel.pages.server_status'); },
    link: serverStatusPageUrl,
  },
  [PANEL_PAGES.runValidators]: {
    get name() { return I18n.t('panel.pages.run_validators'); },
    component: RunValidatorsForm,
  },
  [PANEL_PAGES.createNewComers]: {
    get name() { return I18n.t('panel.pages.create_new_comers'); },
    component: CreateNewcomersPage,
  },
  [PANEL_PAGES.checkRecords]: {
    get name() { return I18n.t('panel.pages.check_records'); },
    component: CheckRecordsPage,
  },
  [PANEL_PAGES.computeAuxiliaryData]: {
    get name() { return I18n.t('panel.pages.compute_auxiliary_data'); },
    component: ComputeAuxiliaryDataPage,
  },
  [PANEL_PAGES.generateDataExports]: {
    get name() { return I18n.t('panel.pages.generate_data_exports'); },
    component: GenerateDataExportsPage,
  },
  [PANEL_PAGES.fixResults]: {
    get name() { return I18n.t('panel.pages.fix_results'); },
    component: FixResultsPage,
  },
  [PANEL_PAGES.mergeProfiles]: {
    get name() { return I18n.t('panel.pages.merge_profiles'); },
    link: mergeProfilesUrl,
  },
  [PANEL_PAGES.mergeUsers]: {
    get name() { return I18n.t('panel.pages.merge_users'); },
    component: MergeUsersPage,
  },
  [PANEL_PAGES.helpfulQueries]: {
    get name() { return I18n.t('panel.pages.helpful_queries'); },
    component: HelpfulQueriesPage,
  },
  [PANEL_PAGES.leadOrganizerRegions]: {
    name: 'Lead Organizer Regions',
    component: LeadOrganizerRegions,
  },
};
