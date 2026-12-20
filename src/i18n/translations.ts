import type { Language } from '../services/types';

export interface Translations {
  brandName: string;
  taglineLines: [string, string, string];
  skip: string;
  signIn: string;
  signUp: string;
  email: string;
  password: string;
  phone: string;
  name: string;
  submit: string;
  sendSignInLink: string;
  checkInboxTitle: string;
  checkInboxDesc: string;
  resendLink: string;
  useDifferentEmail: string;
  confirmEmailToFinish: string;
  noAccountPrompt: string;
  haveAccountPrompt: string;
  emailPlaceholder: string;
  passwordPlaceholder: string;
  phonePlaceholder: string;
  namePlaceholder: string;
  continueWithGoogle: string;
  orDivider: string;
  chooseAvatarColor: string;
  uploadPhoto: string;
  removePhoto: string;
  applyAvatar: string;
  avatarCustomizerTitle: string;
  shareThoughts: string;
  addStory: string;
  storiesLabel: string;
  noStoriesHint: string;
  storyCaptionPlaceholder: string;
  publishStory: string;
  storyBgColor: string;
  storyExpires24h: string;
  deleteStory: string;
  postAction: string;
  photoLabel: string;
  videoLabel: string;
  addMediaUrl: string;
  mediaUrlPlaceholder: string;
  removeMedia: string;
  noPostsTitle: string;
  noPostsDesc: string;
  publishFirstPost: string;
  follow: string;
  following: string;
  like: string;
  comment: string;
  share: string;
  save: string;
  saved: string;
  edit: string;
  delete: string;
  writeComment: string;
  noCommentsYet: string;
  postUpdated: string;
  linkCopied: string;
  menuAccount: string;
  menuChat: string;
  menuHome: string;
  menuAbout: string;
  menuActivities: string;
  menuSaved: string;
  menuStorage: string;
  menuLayoutGuide: string;
  menuSignOut: string;
  profilePosts: string;
  profilePhotos: string;
  profileVideos: string;
  editAvatar: string;
  editBio: string;
  bioPlaceholder: string;
  noProfilePosts: string;
  noProfilePhotos: string;
  noProfileVideos: string;
  chatHubTitle: string;
  enterGroupLink: string;
  enterButton: string;
  createGroupTitle: string;
  groupNamePlaceholder: string;
  inviteLinkAppearHere: string;
  copyLink: string;
  copied: string;
  createButton: string;
  noGroupsHint: string;
  membersCount: string;
  memberCountSingular: string;
  leaveGroup: string;
  groupInfo: string;
  typeMessage: string;
  noMessagesYet: string;
  enterCallLink: string;
  createCall: string;
  videoCallTitle: string;
  cameraOffTitle: string;
  cameraOn: string;
  cameraOff: string;
  micOn: string;
  micOff: string;
  raiseHand: string;
  handRaised: string;
  shareScreen: string;
  stopSharing: string;
  hangUp: string;
  retryCamera: string;
  permissionDeniedMsg: string;
  noDeviceMsg: string;
  unsupportedMediaMsg: string;
  genericMediaErrMsg: string;
  webrtcLocalNote: string;
  webrtcExternalNote: string;
  cancel: string;
  close: string;
  saveChanges: string;
  back: string;
  aboutTitle: string;
  aboutBody1: string;
  aboutBody2: string;
  aboutPillarsTitle: string;
  aboutPillar1: string;
  aboutPillar2: string;
  aboutPillar3: string;
  activitiesTitle: string;
  activitiesEmptyTitle: string;
  activitiesEmptyDesc: string;
  activityPosts: string;
  activityStories: string;
  activityGroups: string;
  savedTitle: string;
  savedEmptyTitle: string;
  savedEmptyDesc: string;
  storageLocalNotice: string;
  storageCloudNotice: string;
  storageEnvHeading: string;
  layoutGuideActive: string;
  justNow: string;
  minutesAgo: string;
  hoursAgo: string;
  daysAgo: string;
  errors: Record<string, string>;
}

const EN: Translations = {
  brandName: 'Smart kemet',
  taglineLines: ['raising', 'archaeological', 'awareness'],
  skip: 'Skip',
  signIn: 'Sign in',
  signUp: 'Sign up',
  email: 'Email',
  password: 'Password',
  phone: 'Phone number',
  name: 'Name',
  submit: 'Submit',
  sendSignInLink: 'Send sign-in link',
  checkInboxTitle: 'Check your email',
  checkInboxDesc: 'We sent a one-click sign-in link (no password needed) to',
  resendLink: 'Resend link',
  useDifferentEmail: 'Use another email',
  confirmEmailToFinish: 'Confirm your email to finish signing in.',
  noAccountPrompt: "Don't have an account?",
  haveAccountPrompt: 'Already have an account?',
  emailPlaceholder: 'you@example.com',
  passwordPlaceholder: 'At least 6 characters',
  phonePlaceholder: '+20 100 000 0000',
  namePlaceholder: 'Your full name',
  continueWithGoogle: 'Continue with Google',
  orDivider: 'or',
  chooseAvatarColor: 'Color',
  uploadPhoto: 'Upload photo',
  removePhoto: 'Remove photo',
  applyAvatar: 'Submit',
  avatarCustomizerTitle: 'Customize avatar',
  shareThoughts: 'Share your thoughts',
  addStory: 'Add Story',
  storiesLabel: 'Stories',
  noStoriesHint: 'No stories published yet. Share the first moment.',
  storyCaptionPlaceholder: 'Write a short archaeological note or update...',
  publishStory: 'Publish story',
  storyBgColor: 'Background',
  storyExpires24h: 'Disappears after 24 hours',
  deleteStory: 'Delete story',
  postAction: 'Publish',
  photoLabel: 'Photo',
  videoLabel: 'Video',
  addMediaUrl: 'Add URL',
  mediaUrlPlaceholder: 'https://example.com/image.jpg',
  removeMedia: 'Remove',
  noPostsTitle: 'No posts yet',
  noPostsDesc:
    'This feed only displays content published by real members. Share a thought, photograph, or video to start the conversation.',
  publishFirstPost: 'Publish first post',
  follow: 'Follow',
  following: 'Following',
  like: 'Like',
  comment: 'Comment',
  share: 'Share',
  save: 'Save',
  saved: 'Saved',
  edit: 'Edit',
  delete: 'Delete',
  writeComment: 'Write a comment...',
  noCommentsYet: 'No comments yet.',
  postUpdated: 'Post updated',
  linkCopied: 'Link copied',
  menuAccount: 'Account',
  menuChat: 'Chat',
  menuHome: 'Feed',
  menuAbout: 'About Smart Kemet',
  menuActivities: 'Activities',
  menuSaved: 'Saved Posts',
  menuStorage: 'Storage mode',
  menuLayoutGuide: 'Layout guide',
  menuSignOut: 'Sign out',
  profilePosts: 'Posts',
  profilePhotos: 'Photos',
  profileVideos: 'Videos',
  editAvatar: 'Change avatar',
  editBio: 'Edit bio',
  bioPlaceholder: 'Add a short note about your archaeological interests',
  noProfilePosts: 'You have not published any posts yet.',
  noProfilePhotos: 'You have not uploaded any photos yet.',
  noProfileVideos: 'You have not uploaded any videos yet.',
  chatHubTitle: 'Chat Hub',
  enterGroupLink: 'Enter the group link',
  enterButton: 'Enter',
  createGroupTitle: 'Create group',
  groupNamePlaceholder: 'Enter group name',
  inviteLinkAppearHere: 'Invite link appears here',
  copyLink: 'Copy link',
  copied: 'Copied',
  createButton: 'Create',
  noGroupsHint: 'Create a group or paste an invite link above to start messaging.',
  membersCount: 'members',
  memberCountSingular: 'member',
  leaveGroup: 'Leave group',
  groupInfo: 'Copy invite link',
  typeMessage: 'Write a message...',
  noMessagesYet: 'No messages in this group yet. Say hello.',
  enterCallLink: 'Enter the call link',
  createCall: 'Create a call',
  videoCallTitle: 'Video call',
  cameraOffTitle: 'Your camera is off',
  cameraOn: 'Camera on',
  cameraOff: 'Camera off',
  micOn: 'Mic on',
  micOff: 'Mic muted',
  raiseHand: 'Raise hand',
  handRaised: 'Hand raised',
  shareScreen: 'Share screen',
  stopSharing: 'Stop sharing',
  hangUp: 'Hang up',
  retryCamera: 'Enable camera & mic',
  permissionDeniedMsg:
    'Camera or microphone permission was denied. Allow access in your browser settings and try again.',
  noDeviceMsg: 'No camera or microphone device was detected on this device.',
  unsupportedMediaMsg:
    'Live camera preview is not supported in this browser context.',
  genericMediaErrMsg: 'Unable to start camera or microphone preview.',
  webrtcLocalNote:
    'Local media preview is active. Connect LiveKit, Daily, or Jitsi via VITE_WEBRTC_PROVIDER to enable multi-user rooms.',
  webrtcExternalNote: 'Connected WebRTC provider:',
  cancel: 'Cancel',
  close: 'Close',
  saveChanges: 'Save',
  back: 'Back',
  aboutTitle: 'About Smart Kemet',
  aboutBody1:
    'Smart kemet is a collaborative digital platform dedicated to raising archaeological awareness and preserving cultural heritage through community dialogue.',
  aboutBody2:
    'Members publish field notes, photographs, educational videos, and short stories, and gather in study groups and live video sessions.',
  aboutPillarsTitle: 'Core Focus',
  aboutPillar1: 'Public education around ancient sites, monuments, and conservation practices.',
  aboutPillar2: 'Open discussion groups connecting enthusiasts, students, and heritage advocates.',
  aboutPillar3: 'Authentic member-published media with respectful attribution and preservation ethics.',
  activitiesTitle: 'Activities',
  activitiesEmptyTitle: 'Your activity summary is quiet',
  activitiesEmptyDesc:
    'Publish stories, posts, photos, or start a group to track your recent contributions here.',
  activityPosts: 'Published posts',
  activityStories: 'Published stories',
  activityGroups: 'Active groups',
  savedTitle: 'Saved Posts',
  savedEmptyTitle: 'No saved posts yet',
  savedEmptyDesc: 'Bookmark posts from the feed to keep references handy here.',
  storageLocalNotice:
    'This session runs in local-only fallback mode because backend environment variables are not configured. Accounts, posts, groups, and media stay in this browser.',
  storageCloudNotice: 'Connected to configured cloud backend.',
  storageEnvHeading: 'Connect a remote backend via environment variables:',
  layoutGuideActive: 'Wireframe guide active',
  justNow: 'Just now',
  minutesAgo: 'm ago',
  hoursAgo: 'h ago',
  daysAgo: 'd ago',
  errors: {
    ERR_NAME_REQUIRED: 'Please enter your name.',
    ERR_INVALID_EMAIL: 'Please enter a valid email address.',
    ERR_PASSWORD_LENGTH: 'Password must be at least 6 characters.',
    ERR_PASSWORD_REQUIRED: 'Please enter your password.',
    ERR_EMAIL_EXISTS: 'An account with this email already exists.',
    ERR_ACCOUNT_NOT_FOUND: 'No account found for this email. Please sign up first.',
    ERR_INVALID_CREDENTIALS: 'Incorrect email or password.',
    ERR_GROUP_NAME_REQUIRED: 'Please enter a group name.',
    ERR_INVALID_GROUP_LINK: 'Please enter a valid group link or invite code.',
    ERR_GROUP_NOT_FOUND: 'No group matches that invite link in this workspace.',
    ERR_INVALID_URL: 'Please enter a valid http(s) media URL.',
    ERR_EMPTY_POST: 'Write a message or attach a photo or video before publishing.',
    ERR_EMPTY_STORY: 'Write a note or attach a photo or video for your story.',
    ERR_AUTH_CANCELLED: 'Sign-in popup was closed before completing. Please try again.',
    ERR_POPUP_BLOCKED:
      'Your browser blocked the Google sign-in popup. Allow pop-ups for this site or open it in Chrome/Safari and try again.',
    ERR_GOOGLE_AUTH_DISABLED:
      'Google Sign-In is disabled in Firebase Console. Enable Google under Authentication → Sign-in method.',
    ERR_NETWORK: 'Network error during sign-in. Check your internet connection and try again.',
    ERR_UNAUTHORIZED_DOMAIN:
      'This domain is not authorized yet. Add it in Firebase Console → Authentication → Settings → Authorized domains.',
    ERR_EMAIL_AUTH_DISABLED:
      'Use "Continue with Google" above, or enable Email/Password in Firebase Console.',
    ERR_EMAIL_LINK_DISABLED:
      'Enable "Email link (passwordless sign-in)" under Firebase Console → Authentication → Sign-in method → Email/Password, or use Google above.',
    ERR_EMAIL_LINK_EXPIRED:
      'This sign-in link expired or was already used. Request a new link.',
    ERR_EMAIL_LINK_NEED_EMAIL:
      'Enter the same email address you used to request this link.',
    ERR_PHONE_REQUIRED: 'Please enter your phone number.',
    ERR_INVALID_PHONE: 'Please enter a valid phone number (digits, spaces, or + prefix).',
    ERR_WRONG_PHONE_FOR_EMAIL: 'This email is already registered with a different phone number.',
    ERR_EMAIL_REGISTERED_OTHER_METHOD:
      'This email was registered earlier with a different method. Use Continue with Google or try another email.',
    ERR_TOO_MANY_REQUESTS: 'Too many requests right now. Wait a moment and try again.',
    ERR_VERIFY_EMAIL:
      'Please verify your email address from the link we sent before signing in.',
    ERR_VIDEO_STORAGE_UNAVAILABLE:
      'Direct video upload requires Firebase Storage rules. Paste an https:// video link instead.',
    ERR_IMAGE_TOO_LARGE: 'This image is too large. Please choose a smaller photo.',
    ERR_INVALID_IMAGE: 'Could not read this image file. Please choose another photo.',
    ERR_CALL_NOT_FOUND: 'No active call matches that link. Check the link or create a new call.',
    ERR_AUDIO_TOO_LONG: 'Voice note is too long. Please keep recordings under 25 seconds.',
    ERR_MIC_UNAVAILABLE: 'Microphone access was denied or unavailable on this device.',
    ERR_GENERIC: 'Something went wrong. Please try again.',
  },
};

const AR: Translations = {
  brandName: 'Smart kemet',
  taglineLines: ['رفع الوعي', 'الأثري', 'والحضاري'],
  skip: 'تخطي',
  signIn: 'تسجيل الدخول',
  signUp: 'إنشاء حساب',
  email: 'البريد الإلكتروني',
  password: 'كلمة المرور',
  phone: 'رقم الموبايل',
  name: 'الاسم',
  submit: 'تأكيد',
  sendSignInLink: 'إرسال رابط الدخول',
  checkInboxTitle: 'راجع بريدك الإلكتروني',
  checkInboxDesc: 'أرسلنا رابط دخول مباشر بدون كلمة مرور إلى',
  resendLink: 'إعادة إرسال الرابط',
  useDifferentEmail: 'استخدم بريدًا آخر',
  confirmEmailToFinish: 'أكد بريدك الإلكتروني لإكمال تسجيل الدخول.',
  noAccountPrompt: 'ليس لديك حساب؟',
  haveAccountPrompt: 'لديك حساب بالفعل؟',
  emailPlaceholder: 'you@example.com',
  passwordPlaceholder: '6 أحرف على الأقل',
  phonePlaceholder: '+20 100 000 0000',
  namePlaceholder: 'اكتب اسمك الكامل',
  continueWithGoogle: 'المتابعة باستخدام Google',
  orDivider: 'أو',
  chooseAvatarColor: 'اللون',
  uploadPhoto: 'رفع صورة',
  removePhoto: 'إزالة الصورة',
  applyAvatar: 'تأكيد',
  avatarCustomizerTitle: 'تخصيص الصورة الشخصية',
  shareThoughts: 'شارك أفكارك',
  addStory: 'إضافة قصة',
  storiesLabel: 'القصص',
  noStoriesHint: 'لا توجد قصص منشورة بعد. شارك أول لحظة.',
  storyCaptionPlaceholder: 'اكتب ملاحظة أثرية قصيرة أو تحديثًا...',
  publishStory: 'نشر القصة',
  storyBgColor: 'الخلفية',
  storyExpires24h: 'تُحذف تلقائيًا بعد 24 ساعة',
  deleteStory: 'حذف القصة',
  postAction: 'نشر',
  photoLabel: 'صورة',
  videoLabel: 'فيديو',
  addMediaUrl: 'إضافة رابط',
  mediaUrlPlaceholder: 'https://example.com/image.jpg',
  removeMedia: 'إزالة',
  noPostsTitle: 'لا توجد منشورات بعد',
  noPostsDesc:
    'تعرض هذه الصفحة فقط ما ينشره المستخدمون فعليًا. شارك فكرة أو صورة أو فيديو لبدء النقاش.',
  publishFirstPost: 'انشر أول منشور',
  follow: 'متابعة',
  following: 'تمت المتابعة',
  like: 'إعجاب',
  comment: 'تعليق',
  share: 'مشاركة',
  save: 'حفظ',
  saved: 'محفوظ',
  edit: 'تعديل',
  delete: 'حذف',
  writeComment: 'اكتب تعليقًا...',
  noCommentsYet: 'لا توجد تعليقات بعد.',
  postUpdated: 'تم تحديث المنشور',
  linkCopied: 'تم نسخ الرابط',
  menuAccount: 'الحساب',
  menuChat: 'المحادثات',
  menuHome: 'الرئيسية',
  menuAbout: 'عن Smart Kemet',
  menuActivities: 'الأنشطة',
  menuSaved: 'المنشورات المحفوظة',
  menuStorage: 'وضع التخزين',
  menuLayoutGuide: 'دليل التخطيط',
  menuSignOut: 'تسجيل الخروج',
  profilePosts: 'المنشورات',
  profilePhotos: 'الصور',
  profileVideos: 'الفيديوهات',
  editAvatar: 'تغيير الصورة',
  editBio: 'تعديل النبذة',
  bioPlaceholder: 'أضف نبذة قصيرة عن اهتماماتك الأثرية',
  noProfilePosts: 'لم تقم بنشر أي منشورات بعد.',
  noProfilePhotos: 'لم تقم برفع أي صور بعد.',
  noProfileVideos: 'لم تقم برفع أي فيديوهات بعد.',
  chatHubTitle: 'مركز المحادثات',
  enterGroupLink: 'أدخل رابط المجموعة',
  enterButton: 'دخول',
  createGroupTitle: 'إنشاء مجموعة',
  groupNamePlaceholder: 'اكتب اسم المجموعة',
  inviteLinkAppearHere: 'هنا يظهر الرابط',
  copyLink: 'نسخ الرابط',
  copied: 'تم النسخ',
  createButton: 'إنشاء',
  noGroupsHint: 'أنشئ مجموعة أو الصق رابط دعوة أعلاه لبدء المحادثة.',
  membersCount: 'أعضاء',
  memberCountSingular: 'عضو',
  leaveGroup: 'مغادرة المجموعة',
  groupInfo: 'نسخ رابط الدعوة',
  typeMessage: 'اكتب رسالة...',
  noMessagesYet: 'لا توجد رسائل في هذه المجموعة بعد. ابدأ التحية.',
  enterCallLink: 'أدخل رابط المكالمة',
  createCall: 'إنشاء مكالمة',
  videoCallTitle: 'مكالمة فيديو',
  cameraOffTitle: 'الكاميرا مغلقة',
  cameraOn: 'تشغيل الكاميرا',
  cameraOff: 'إيقاف الكاميرا',
  micOn: 'الميكروفون يعمل',
  micOff: 'كتم الميكروفون',
  raiseHand: 'رفع اليد',
  handRaised: 'اليد مرفوعة',
  shareScreen: 'مشاركة الشاشة',
  stopSharing: 'إيقاف المشاركة',
  hangUp: 'إنهاء المكالمة',
  retryCamera: 'تفعيل الكاميرا والميكروفون',
  permissionDeniedMsg:
    'تم رفض إذن الكاميرا أو الميكروفون. اسمح بالوصول من إعدادات المتصفح ثم أعد المحاولة.',
  noDeviceMsg: 'لم يتم العثور على كاميرا أو ميكروفون على هذا الجهاز.',
  unsupportedMediaMsg: 'معاينة الكاميرا المباشرة غير مدعومة في هذا المتصفح.',
  genericMediaErrMsg: 'تعذر تشغيل الكاميرا أو الميكروفون.',
  webrtcLocalNote:
    'تعمل المعاينة المحلية للكاميرا والصوت. يمكنك ربط LiveKit أو Daily أو Jitsi عبر VITE_WEBRTC_PROVIDER لغرف متعددة المستخدمين.',
  webrtcExternalNote: 'مزود الاتصال المتصل:',
  cancel: 'إلغاء',
  close: 'إغلاق',
  saveChanges: 'حفظ',
  back: 'رجوع',
  aboutTitle: 'عن Smart Kemet',
  aboutBody1:
    'منصة رقمية تعاونية مخصصة لرفع الوعي الأثري والحفاظ على التراث الثقافي من خلال الحوار المجتمعي.',
  aboutBody2:
    'ينشر الأعضاء الملاحظات الميدانية والصور والفيديوهات التعليمية والقصص القصيرة، ويجتمعون في مجموعات نقاش ومكالمات فيديو مباشرة.',
  aboutPillarsTitle: 'المحاور الأساسية',
  aboutPillar1: 'نشر المعرفة العامة حول المواقع الأثرية والآثار وممارسات الحفظ.',
  aboutPillar2: 'مجموعات نقاش مفتوحة تجمع المهتمين والطلاب وداعمي التراث.',
  aboutPillar3: 'محتوى أصيل ينشره الأعضاء مع احترام التوثيق وأخلاقيات صون التراث.',
  activitiesTitle: 'الأنشطة',
  activitiesEmptyTitle: 'سجل أنشطتك هادئ حاليًا',
  activitiesEmptyDesc: 'انشر قصصًا أو منشورات أو صورًا أو أنشئ مجموعة لمتابعة مساهماتك هنا.',
  activityPosts: 'المنشورات المنشورة',
  activityStories: 'القصص المنشورة',
  activityGroups: 'المجموعات النشطة',
  savedTitle: 'المنشورات المحفوظة',
  savedEmptyTitle: 'لا توجد منشورات محفوظة بعد',
  savedEmptyDesc: 'احفظ المنشورات من الصفحة الرئيسية للعودة إليها بسهولة هنا.',
  storageLocalNotice:
    'تعمل هذه الجلسة بوضع التخزين المحلي فقط لعدم إعداد متغيرات الخادم الخلفي. تبقى الحسابات والمنشورات والمجموعات والوسائط داخل هذا المتصفح.',
  storageCloudNotice: 'متصل بالخادم السحابي المُعد.',
  storageEnvHeading: 'ربط خادم خلفي عبر متغيرات البيئة:',
  layoutGuideActive: 'دليل التخطيط مُفعّل',
  justNow: 'الآن',
  minutesAgo: 'د',
  hoursAgo: 'س',
  daysAgo: 'ي',
  errors: {
    ERR_NAME_REQUIRED: 'يرجى إدخال الاسم.',
    ERR_INVALID_EMAIL: 'يرجى إدخال بريد إلكتروني صحيح.',
    ERR_PASSWORD_LENGTH: 'يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.',
    ERR_PASSWORD_REQUIRED: 'يرجى إدخال كلمة المرور.',
    ERR_EMAIL_EXISTS: 'يوجد حساب مسجل بهذا البريد الإلكتروني بالفعل.',
    ERR_ACCOUNT_NOT_FOUND: 'لا يوجد حساب بهذا البريد. يرجى إنشاء حساب أولًا.',
    ERR_INVALID_CREDENTIALS: 'البريد الإلكتروني أو كلمة المرور غير صحيحة.',
    ERR_GROUP_NAME_REQUIRED: 'يرجى إدخال اسم المجموعة.',
    ERR_INVALID_GROUP_LINK: 'يرجى إدخال رابط مجموعة أو رمز دعوة صحيح.',
    ERR_GROUP_NOT_FOUND: 'لا توجد مجموعة مطابقة لهذا الرابط في مساحة العمل.',
    ERR_INVALID_URL: 'يرجى إدخال رابط وسائط صحيح يبدأ بـ http أو https.',
    ERR_EMPTY_POST: 'اكتب نصًا أو أرفق صورة أو فيديو قبل النشر.',
    ERR_EMPTY_STORY: 'اكتب ملاحظة أو أرفق صورة أو فيديو للقصّة.',
    ERR_AUTH_CANCELLED: 'تم إغلاق نافذة تسجيل الدخول قبل الإكمال. حاول مرة أخرى.',
    ERR_POPUP_BLOCKED:
      'قام المتصفح بحظر نافذة تسجيل دخول Google. اسمح بالنوافذ المنبثقة لهذا الموقع أو افتحه في Chrome/Safari ثم حاول مجددًا.',
    ERR_GOOGLE_AUTH_DISABLED:
      'تسجيل دخول Google مغلق في لوحة Firebase. فعّله من Authentication → Sign-in method.',
    ERR_NETWORK: 'خطأ في الاتصال بالإنترنت أثناء تسجيل الدخول. حاول مرة أخرى.',
    ERR_UNAUTHORIZED_DOMAIN:
      'هذا الدومين غير مضاف بعد. أضفه في Firebase Console → Authentication → Settings → Authorized domains.',
    ERR_EMAIL_AUTH_DISABLED:
      'استخدم زر Google أعلاه أو فعّل Email/Password من لوحة Firebase.',
    ERR_EMAIL_LINK_DISABLED:
      'فعّل خيار Email link (passwordless sign-in) داخل Firebase Console → Authentication → Sign-in method → Email/Password أو استخدم Google أعلاه.',
    ERR_EMAIL_LINK_EXPIRED: 'انتهت صلاحية رابط الدخول أو استُخدم من قبل. اطلب رابطًا جديدًا.',
    ERR_EMAIL_LINK_NEED_EMAIL: 'أدخل نفس البريد الإلكتروني الذي طلبت به الرابط.',
    ERR_PHONE_REQUIRED: 'يرجى إدخال رقم الموبايل.',
    ERR_INVALID_PHONE: 'يرجى إدخال رقم موبايل صحيح.',
    ERR_WRONG_PHONE_FOR_EMAIL: 'هذا البريد الإلكتروني مسجل برقم موبايل مختلف.',
    ERR_EMAIL_REGISTERED_OTHER_METHOD:
      'هذا البريد الإلكتروني مسجل سابقًا بطريقة مختلفة. استخدم زر Google أعلاه أو جرب بريدًا آخر.',
    ERR_TOO_MANY_REQUESTS: 'تم إرسال طلبات كثيرة. انتظر قليلًا ثم حاول مرة أخرى.',
    ERR_VERIFY_EMAIL: 'يرجى تأكيد بريدك الإلكتروني من الرابط المرسل قبل تسجيل الدخول.',
    ERR_VIDEO_STORAGE_UNAVAILABLE:
      'رفع الفيديو المباشر يحتاج تفعيل Firebase Storage. الصق رابط فيديو https:// بدلًا من ذلك.',
    ERR_IMAGE_TOO_LARGE: 'حجم الصورة كبير جدًا. اختر صورة أصغر.',
    ERR_INVALID_IMAGE: 'تعذر قراءة ملف الصورة.',
    ERR_CALL_NOT_FOUND: 'لا توجد مكالمة نشطة مطابقة لهذا الرابط.',
    ERR_AUDIO_TOO_LONG: 'التسجيل الصوتي طويل جدًا. اجعل مدته أقل من 25 ثانية.',
    ERR_MIC_UNAVAILABLE: 'تم رفض إذن الميكروفون أو غير متاح على هذا الجهاز.',
    ERR_GENERIC: 'حدث خطأ ما. يرجى المحاولة مرة أخرى.',
  },
};

export const TRANSLATIONS: Record<Language, Translations> = { en: EN, ar: AR };

export function formatRelativeTime(iso: string, t: Translations): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.max(0, Math.floor(diffMs / 60000));
  if (minutes < 1) return t.justNow;
  if (minutes < 60) return `${minutes}${t.minutesAgo}`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}${t.hoursAgo}`;
  const days = Math.floor(hours / 24);
  return `${days}${t.daysAgo}`;
}
