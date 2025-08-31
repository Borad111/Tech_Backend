import userModel from "../models/userModels.js";
import UserGoogle from "../models/userGoogleModel.js";

export const getUserData = async (req, res) => {
  try {
    const userId = req.userId;
    const provider = req.provider || 'local';

    if (!userId) {
      return res.json({ success: false, message: 'User ID is required' });
    }

    let user;
    if (provider === 'google') {
      user = await UserGoogle.findById(userId);
      if (!user) return res.json({ success: false, message: 'User not Found' });
      return res.json({
        success: true,
        UserData: {
          name: user.name,
          email: user.email,
          isAccountVerified: true,
          avatar: user.picture
        }
      });
    } else {
      user = await userModel.findById(userId);
      if (!user) return res.json({ success: false, message: 'User not Found' });
      return res.json({
        success: true,
        UserData: {
          name: user.name,
          isAccountVerified: user.isAccountVerified
        }
      });
    }
  } catch (error) {
    return res.json({ success: false, message: error.message });
  }
};
