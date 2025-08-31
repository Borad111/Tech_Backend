import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import userModel from '../models/userModels.js';
import transporter from '../config/nodemailer.js';
import UserGoogle from '../models/userGoogleModel.js';
import Technician from '../models/Technician.js';


 // nodemailer transporter

// Register Controller
export const register = async (req, res) => {
  try {
    if (!req.files || !req.files.idProof || !req.files.photo) {
      return res.status(400).json({
        success: false,
        message: "ID proof and photo are required",
      });
    }

    const {
      name,
      email,
      password,
      address,
      serviceCategoryID,
      bankAccountNo,
      ifscCode,
    } = req.body;

    if (
      !name ||
      !email ||
      !password ||
      !address ||
      !serviceCategoryID ||
      !bankAccountNo ||
      !ifscCode
    ) {
      return res.status(400).json({
        success: false,
        message: "All fields are required",
      });
    }

    const existingTechnician = await Technician.findOne({ Email: email });
    if (existingTechnician) {
      return res.status(409).json({
        success: false,
        message: "Technician already exists with this email",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const idProofPath = `/uploads/idProofs/${req.files.idProof[0].filename}`;
    const photoPath = `/uploads/photos/${req.files.photo[0].filename}`;

    // 🔹 Generate OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();

    const technician = new Technician({
      Name: name,
      Email: email,
      Password: hashedPassword,
      Address: address,
      ServiceCategoryID: serviceCategoryID,
      BankAccountNo: bankAccountNo,
      IFSCCode: ifscCode,
      IDProof: idProofPath,
      Photo: photoPath,
      otp: otp, // DB me otp save (extra field banana padega schema me)
      otpExpiry: Date.now() + 15 * 60 * 1000, // 15 min valid
    });

    await technician.save();

    const token = jwt.sign({ id: technician._id }, process.env.JWT_SECRET, {
      expiresIn: "7d",
    });

    res.cookie("token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: process.env.NODE_ENV === "production" ? "none" : "strict",
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    // 🔹 Send OTP Email
    const mailOptions = {
      from: process.env.SENDER_EMAIL,
      to: email,
      subject: "Verify your Skill-Swap Account - OTP",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #4F46E5;">Welcome to Skill-Swap!</h2>
          <p>Dear ${name},</p>
          <p>Use the OTP below to verify your account:</p>
          <h3 style="background:#4F46E5; color:white; display:inline-block; padding:10px 20px; border-radius:8px;">
            ${otp}
          </h3>
          <p>This OTP is valid for 15 minutes.</p>
          <p>Thank you for joining Skill-Swap!</p>
        </div>
      `,
    };

    try {
      await transporter.sendMail(mailOptions);
    } catch (emailError) {
      console.error("OTP Email sending failed:", emailError);
    }

    return res.status(201).json({
      success: true,
      message: "Technician registered successfully. OTP sent to email.",
      data: {
        id: technician._id,
        name: technician.Name,
        email: technician.Email,
      },
    });
  } catch (error) {
    console.error("Registration error:", error);

    if (error.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({
        success: false,
        message: "File too large. Maximum size is 5MB",
      });
    }

    return res.status(500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};


// ================= LOGIN =================
export const login = async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ 
      success: false, 
      message: 'Email and Password are required' 
    });
  }

  try {
    const technician = await Technician.findOne({ Email: email });
    if (!technician) {
      return res.status(401).json({ 
        success: false, 
        message: 'Invalid email or password' 
      });
    }

    // Check if technician is approved
    if (technician.VerifyStatus !== 'Approved') {
      return res.status(403).json({ 
        success: false, 
        message: 'Your account is not yet approved. Please wait for verification.' 
      });
    }

    // Check if technician is active
    if (technician.ActiveStatus !== 'Active') {
      return res.status(403).json({ 
        success: false, 
        message: 'Your account has been deactivated. Please contact support.' 
      });
    }

    const isMatch = await bcrypt.compare(password, technician.Password);
    if (!isMatch) {
      return res.status(401).json({ 
        success: false, 
        message: 'Invalid email or password' 
      });
    }

    const token = jwt.sign({ id: technician._id }, process.env.JWT_SECRET, { expiresIn: '7d' });

    res.cookie('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000
    });

    return res.json({ 
      success: true, 
      message: "Login successful",
      data: {
        id: technician._id,
        name: technician.Name,
        email: technician.Email,
        photo: technician.Photo
      }
    });

  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ 
      success: false, 
      message: error.message || 'Internal server error' 
    });
  }
};
// ================= GOOGLE LOGIN =================
export const googleLogin = async (req, res) => {
  try {
    const { googleId, name, email, picture } = req.body;

    if (!googleId || !email) {
      return res.json({ success: false, message: "Google login failed. Missing data" });
    }

    let user = await UserGoogle.findOne({ googleId });

    if (!user) {
      user = new UserGoogle({
        googleId,
        name,
        email,
        picture
      });
      await user.save();
    }

    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' });

    res.cookie("token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: process.env.NODE_ENV === "production" ? "none" : "strict",
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    return res.json({ success: true, message: "Google login successful" });

  } catch (error) {
    return res.json({ success: false, message: error.message });
  }
};

// ================= LOGOUT =================
export const logout = async (req, res) => {
  try {
    res.clearCookie('token', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'strict',
    });
    return res.json({ success: true, message: "Logged Out" });
  } catch (error) {
    return res.json({ success: false, message: error.message });
  }
};

// ================= SEND VERIFY OTP =================
export const sendVerifyotp = async (req, res) => {
  try {
    const userId = req.userId;
    const user = await userModel.findById(userId);
    if (!user) return res.json({ success: false, message: "User not found" });
    if (user.isAccountVerified) {
      return res.json({ success: false, message: "Account Already Verified" });
    }

    const otp = String(Math.floor(100000 + Math.random() * 900000));
    user.verifyOtp = otp;
    user.verifyOtpExpireAt = Date.now() + 24 * 60 * 60 * 1000;
    await user.save();

    const mailOptions = {
      from: process.env.SENDER_EMAIL,
      to: user.email,
      subject: "Account Verification OTP",
      text: `Your OTP is ${otp}. Verify your account using this OTP.`,
    };

    await transporter.sendMail(mailOptions);
    res.json({ success: true, message: "Verification OTP sent to email" });
  } catch (error) {
    return res.json({ success: false, message: error.message });
  }
};

// ================= VERIFY EMAIL =================
export const verifyEmail = async (req, res) => {
  const userId = req.userId;
  const { otp } = req.body;

  if (!userId || !otp) {
    return res.json({ success: false, message: 'Missing details' });
  }

  try {
    const user = await Technician.findById(userId);
    if (!user) return res.json({ success: false, message: 'User not found' });

    // check OTP
    if (!user.otp || user.otp !== otp) {
      return res.json({ success: false, message: 'Invalid OTP' });
    }

    // check expiry
    if (user.otpExpiry < Date.now()) {
      return res.json({ success: false, message: 'OTP expired' });
    }

    // mark verified
    user.VerifyStatus = "Approved";   // ya jo bhi status tum chaho
    user.otp = "";
    user.otpExpiry = null;

    await user.save();

    return res.json({ success: true, message: 'Email verified successfully' });
  } catch (error) {
    return res.json({ success: false, message: error.message });
  }
};


// ================= IS AUTH =================
export const isAuthenticated = async (req, res) => {
  try {
    return res.json({ success: true });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};

// ================= SEND RESET OTP =================
export const sendResetOtp = async (req, res) => {
  const { email } = req.body;

  if (!email) return res.json({ success: false, message: 'Email is Required' });

  try {
    const user = await userModel.findOne({ email });
    if (!user) return res.json({ success: false, message: 'User Not Found ' });

    const otp = String(Math.floor(100000 + Math.random() * 900000));
    user.resetOtp = otp;
    user.resetOtpExpireAt = Date.now() + 15 * 60 * 1000;
    await user.save();

    const mailOptions = {
      from: process.env.SENDER_EMAIL,
      to: user.email,
      subject: "Password Reset OTP",
      text: `Your OTP for resetting your password is ${otp}. Use this OTP to proceed.`,
    };

    await transporter.sendMail(mailOptions);
    return res.json({ success: true, message: 'OTP sent to your Email' });

  } catch (error) {
    return res.json({ success: false, message: error.message });
  }
};

// ================= RESET PASSWORD =================
export const resetPassword = async (req, res) => {
  const { email, otp, newPassword } = req.body;

  if (!email || !otp || !newPassword) {
    return res.json({ success: false, message: 'Email, OTP, and new password are required' });
  }

  try {
    const user = await userModel.findOne({ email });
    if (!user) return res.json({ success: false, message: 'User not found' });

    if (!user.resetOtp || user.resetOtp !== otp) {
      return res.json({ success: false, message: 'Invalid OTP' });
    }

    if (user.resetOtpExpireAt < Date.now()) {
      return res.json({ success: false, message: 'OTP is expired' });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    user.password = hashedPassword;
    user.resetOtp = '';
    user.resetOtpExpireAt = 0;
    await user.save();

    return res.json({ success: true, message: 'Password has been reset successfully' });

  } catch (error) {
    return res.json({ success: false, message: error.message });
  }
};
