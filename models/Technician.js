// models/Technician.js
import mongoose from "mongoose";
const technicianSchema = new mongoose.Schema({
  Name: {
    type: String,
    required: true,
    maxlength: 100,
  },
  Email: {
    type: String,
    required: true,
    unique: true,
    maxlength: 100,
  },

  Password: {
    type: String,
    required: true,
  },
  Address: {
    type: String,
    default: null,
  },
  IDProof: {
    type: String,
    default: null,
  },
  Photo: {
    type: String,
    default: null,
  },
  VerifyStatus: {
    type: String,
    enum: ["Pending", "Approved", "Rejected"],
    default: "Pending",
  },
  ActiveStatus: {
    type: String,
    enum: ["Active", "Deactive"],
    default: "Active",
  },
  ServiceCategoryID: {
        type: Number,
    required: true,
  },
  otp: { type: String },
otpExpiry: { type: Date },

  BankAccountNo: {
    type: String,
    required: true,
    maxlength: 30,
  },
  IFSCCode: {
    type: String,
    required: true,
    maxlength: 20,
  },
}, { timestamps: true });

const  Technician= mongoose.model("Technician", technicianSchema);

export default Technician;



