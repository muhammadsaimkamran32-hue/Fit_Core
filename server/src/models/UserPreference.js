
const mongoose = require('mongoose');
const { GROUP_KEYS } = require('../config/notificationGroups');

const schema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },

    // Existing nutrition targets - preserved
    nutritionTargets: {
      calories: { type: Number, default: 2300, min: 800, max: 8000 },
      protein: { type: Number, default: 160, min: 0, max: 500 },
      carbs: { type: Number, default: 260, min: 0, max: 1000 },
      fat: { type: Number, default: 70, min: 0, max: 400 },
      water: { type: Number, default: 8, min: 1, max: 30 },
    },

    // Existing privacy setting - preserved
    publicProfile: {
      type: Boolean,
      default: false,
      index: true,
    },

    // Notification preferences
    notifications: {
      sound: {
        type: Boolean,
        default: true,
      },

      volume: {
        type: Number,
        default: 0.7,
        min: 0,
        max: 1,
      },

      popup: {
        type: Boolean,
        default: true,
      },

      browserPush: {
        type: Boolean,
        default: false,
      },

      muted: [{
        type: String,
        enum: GROUP_KEYS,
      }],

      // High-priority email notifications
      emailHigh: {
        type: Boolean,
        default: false,
      },

      // Quiet hours
      quiet: {
        enabled: {
          type: Boolean,
          default: false,
        },
        start: {
          type: String,
          default: '22:00',
        },
        end: {
          type: String,
          default: '07:00',
        },
        tz: {
          type: String,
          default: 'UTC',
        },
      },
    },

        // Display preferences (Module 12): units aur theme
    units: { type: String, enum: ['metric', 'imperial'], default: 'metric' },
    theme: { type: String, enum: ['dark', 'light', 'system'], default: 'dark' },

    // Existing welcome flag - preserved
    welcomeSent: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

// Create preferences with defaults for a user
schema.statics.forUser = async function (userId) {
  return (await this.findOne({ userId })) || this.create({ userId });
};

module.exports = mongoose.model('UserPreference', schema);
