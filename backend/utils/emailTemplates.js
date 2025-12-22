/**
 * Email Templates for MindMesh
 * HTML email templates for various notification types
 */

const baseStyles = `
  body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; line-height: 1.6; color: #333; }
  .container { max-width: 600px; margin: 0 auto; padding: 20px; }
  .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
  .header h1 { margin: 0; font-size: 28px; }
  .content { background: #ffffff; padding: 30px; border: 1px solid #e0e0e0; }
  .footer { background: #f5f5f5; padding: 20px; text-align: center; font-size: 12px; color: #666; border-radius: 0 0 10px 10px; }
  .button { display: inline-block; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; margin: 20px 0; }
  .button:hover { opacity: 0.9; }
  .highlight { background: #f0f4ff; padding: 15px; border-radius: 5px; margin: 15px 0; }
  .info-box { border-left: 4px solid #667eea; padding-left: 15px; margin: 15px 0; }
`;

const wrapTemplate = (content) => `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>${baseStyles}</style>
</head>
<body>
  <div class="container">
    ${content}
    <div class="footer">
      <p>© ${new Date().getFullYear()} MindMesh - Peer-to-Peer Skill Exchange</p>
      <p>You're receiving this email because you're a member of MindMesh.</p>
    </div>
  </div>
</body>
</html>
`;

/**
 * Welcome email template
 */
const welcomeEmail = (userName, verificationLink) => {
  const content = `
    <div class="header">
      <h1>Welcome to MindMesh! 🎉</h1>
    </div>
    <div class="content">
      <h2>Hi ${userName}!</h2>
      <p>Welcome to MindMesh, the peer-to-peer skill exchange platform where everyone is both a teacher and a learner!</p>
      
      <p>Here's what you can do now:</p>
      <ul>
        <li>Complete your profile with skills you can teach and want to learn</li>
        <li>Browse matches and find people with complementary skills</li>
        <li>Connect with others and start exchanging knowledge</li>
        <li>Schedule sessions and grow together</li>
      </ul>
      
      <p>First, please verify your email address:</p>
      <p style="text-align: center;">
        <a href="${verificationLink}" class="button">Verify Email Address</a>
      </p>
      
      <p>If the button doesn't work, copy and paste this link into your browser:</p>
      <p style="word-break: break-all; font-size: 12px;">${verificationLink}</p>
      
      <p>This verification link expires in 24 hours.</p>
      
      <p>Happy learning!</p>
      <p>The MindMesh Team</p>
    </div>
  `;
  return wrapTemplate(content);
};

/**
 * Email verification template
 */
const emailVerification = (userName, verificationLink) => {
  const content = `
    <div class="header">
      <h1>Verify Your Email</h1>
    </div>
    <div class="content">
      <h2>Hi ${userName}!</h2>
      <p>Please verify your email address to complete your MindMesh registration.</p>
      
      <p style="text-align: center;">
        <a href="${verificationLink}" class="button">Verify Email Address</a>
      </p>
      
      <p>If the button doesn't work, copy and paste this link into your browser:</p>
      <p style="word-break: break-all; font-size: 12px;">${verificationLink}</p>
      
      <p>This verification link expires in 24 hours.</p>
      
      <p>If you didn't create an account with MindMesh, you can safely ignore this email.</p>
    </div>
  `;
  return wrapTemplate(content);
};

/**
 * Password reset template
 */
const passwordReset = (userName, resetLink) => {
  const content = `
    <div class="header">
      <h1>Reset Your Password</h1>
    </div>
    <div class="content">
      <h2>Hi ${userName}!</h2>
      <p>We received a request to reset your password. Click the button below to create a new password:</p>
      
      <p style="text-align: center;">
        <a href="${resetLink}" class="button">Reset Password</a>
      </p>
      
      <p>If the button doesn't work, copy and paste this link into your browser:</p>
      <p style="word-break: break-all; font-size: 12px;">${resetLink}</p>
      
      <div class="info-box">
        <p><strong>Important:</strong> This link expires in 10 minutes for security reasons.</p>
      </div>
      
      <p>If you didn't request a password reset, please ignore this email or contact support if you have concerns.</p>
    </div>
  `;
  return wrapTemplate(content);
};

/**
 * Connection request template
 */
const connectionRequest = (
  recipientName,
  senderName,
  senderSkills,
  message,
  actionLink
) => {
  const content = `
    <div class="header">
      <h1>New Connection Request!</h1>
    </div>
    <div class="content">
      <h2>Hi ${recipientName}!</h2>
      <p><strong>${senderName}</strong> wants to connect with you on MindMesh!</p>
      
      <div class="highlight">
        <p><strong>${senderName}'s Skills:</strong></p>
        <p>${senderSkills.join(", ")}</p>
      </div>
      
      ${
        message
          ? `
        <div class="info-box">
          <p><strong>Their message:</strong></p>
          <p>"${message}"</p>
        </div>
      `
          : ""
      }
      
      <p style="text-align: center;">
        <a href="${actionLink}" class="button">View Request</a>
      </p>
      
      <p>Connect with ${senderName} and start exchanging skills!</p>
    </div>
  `;
  return wrapTemplate(content);
};

/**
 * Connection accepted template
 */
const connectionAccepted = (recipientName, accepterName, actionLink) => {
  const content = `
    <div class="header">
      <h1>Connection Accepted! 🎉</h1>
    </div>
    <div class="content">
      <h2>Great news, ${recipientName}!</h2>
      <p><strong>${accepterName}</strong> accepted your connection request!</p>
      
      <p>You can now:</p>
      <ul>
        <li>Send messages and chat in real-time</li>
        <li>Schedule learning sessions</li>
        <li>Start exchanging skills and knowledge</li>
      </ul>
      
      <p style="text-align: center;">
        <a href="${actionLink}" class="button">Start Chatting</a>
      </p>
    </div>
  `;
  return wrapTemplate(content);
};

/**
 * Session scheduled template
 */
const sessionScheduled = (
  recipientName,
  schedulerName,
  sessionDate,
  sessionTime,
  duration,
  skill,
  actionLink
) => {
  const content = `
    <div class="header">
      <h1>Session Scheduled! 📅</h1>
    </div>
    <div class="content">
      <h2>Hi ${recipientName}!</h2>
      <p><strong>${schedulerName}</strong> has scheduled a learning session with you!</p>
      
      <div class="highlight">
        <p><strong>Session Details:</strong></p>
        <ul>
          <li><strong>Date:</strong> ${sessionDate}</li>
          <li><strong>Time:</strong> ${sessionTime}</li>
          <li><strong>Duration:</strong> ${duration} minutes</li>
          ${skill ? `<li><strong>Topic:</strong> ${skill}</li>` : ""}
        </ul>
      </div>
      
      <p style="text-align: center;">
        <a href="${actionLink}" class="button">View Session Details</a>
      </p>
      
      <p>Don't forget to prepare for your session!</p>
    </div>
  `;
  return wrapTemplate(content);
};

/**
 * Session reminder template
 */
const sessionReminder = (
  userName,
  partnerName,
  sessionDate,
  sessionTime,
  timeUntil,
  actionLink
) => {
  const content = `
    <div class="header">
      <h1>Session Reminder ⏰</h1>
    </div>
    <div class="content">
      <h2>Hi ${userName}!</h2>
      <p>Your learning session with <strong>${partnerName}</strong> starts in <strong>${timeUntil}</strong>!</p>
      
      <div class="highlight">
        <p><strong>Session Details:</strong></p>
        <ul>
          <li><strong>Date:</strong> ${sessionDate}</li>
          <li><strong>Time:</strong> ${sessionTime}</li>
          <li><strong>With:</strong> ${partnerName}</li>
        </ul>
      </div>
      
      <p style="text-align: center;">
        <a href="${actionLink}" class="button">Join Session</a>
      </p>
      
      <p>Make sure you're prepared and have a stable internet connection!</p>
    </div>
  `;
  return wrapTemplate(content);
};

/**
 * Session cancelled template
 */
const sessionCancelled = (
  recipientName,
  cancellerName,
  sessionDate,
  reason
) => {
  const content = `
    <div class="header" style="background: linear-gradient(135deg, #ff6b6b 0%, #ffa500 100%);">
      <h1>Session Cancelled</h1>
    </div>
    <div class="content">
      <h2>Hi ${recipientName},</h2>
      <p>Unfortunately, <strong>${cancellerName}</strong> has cancelled the session scheduled for <strong>${sessionDate}</strong>.</p>
      
      ${
        reason
          ? `
        <div class="info-box">
          <p><strong>Reason:</strong> ${reason}</p>
        </div>
      `
          : ""
      }
      
      <p>Don't worry! You can always reschedule or find another time that works for both of you.</p>
      
      <p>We hope you can connect again soon!</p>
    </div>
  `;
  return wrapTemplate(content);
};

/**
 * Feedback received template
 */
const feedbackReceived = (userName, reviewerName, rating, actionLink) => {
  const stars = "⭐".repeat(Math.round(rating));
  const content = `
    <div class="header">
      <h1>New Feedback Received! ${stars}</h1>
    </div>
    <div class="content">
      <h2>Hi ${userName}!</h2>
      <p><strong>${reviewerName}</strong> left you feedback from your recent session!</p>
      
      <div class="highlight">
        <p><strong>Rating:</strong> ${rating}/5 ${stars}</p>
      </div>
      
      <p style="text-align: center;">
        <a href="${actionLink}" class="button">View Feedback</a>
      </p>
      
      <p>Keep up the great work!</p>
    </div>
  `;
  return wrapTemplate(content);
};

/**
 * New message notification template
 */
const newMessage = (recipientName, senderName, preview, actionLink) => {
  const content = `
    <div class="header">
      <h1>New Message 💬</h1>
    </div>
    <div class="content">
      <h2>Hi ${recipientName}!</h2>
      <p>You have a new message from <strong>${senderName}</strong>:</p>
      
      <div class="info-box">
        <p>"${
          preview.length > 100 ? preview.substring(0, 100) + "..." : preview
        }"</p>
      </div>
      
      <p style="text-align: center;">
        <a href="${actionLink}" class="button">Read Message</a>
      </p>
    </div>
  `;
  return wrapTemplate(content);
};

module.exports = {
  welcomeEmail,
  emailVerification,
  passwordReset,
  connectionRequest,
  connectionAccepted,
  sessionScheduled,
  sessionReminder,
  sessionCancelled,
  feedbackReceived,
  newMessage,
};
