const express = require('express');
const router = express.Router();
const User = require('../models/User');
const FoodPost = require('../models/FoodPost');

// Get comprehensive analytics data
router.get('/', async (req, res) => {
    try {
        // Get basic counts
        const totalRestaurants = await User.countDocuments({ userType: 'restaurant' });
        const totalNGOs = await User.countDocuments({ userType: 'ngo' });
        const totalPosts = await FoodPost.countDocuments();
        const takenPosts = await FoodPost.countDocuments({ status: 'taken' });
        const successRate = totalPosts > 0 ? Math.round((takenPosts / totalPosts) * 100) : 0;

        // Get most active restaurants
        const restaurantActivity = await FoodPost.aggregate([
            {
                $group: {
                    _id: '$restaurant',
                    totalPosts: { $sum: 1 },
                    takenPosts: {
                        $sum: { $cond: [{ $eq: ['$status', 'taken'] }, 1, 0] }
                    }
                }
            },
            {
                $lookup: {
                    from: 'users',
                    localField: '_id',
                    foreignField: '_id',
                    as: 'restaurantInfo'
                }
            },
            {
                $unwind: '$restaurantInfo'
            },
            {
                $match: {
                    'restaurantInfo.userType': 'restaurant'
                }
            },
            {
                $project: {
                    name: '$restaurantInfo.name',
                    location: '$restaurantInfo.location',
                    totalPosts: 1,
                    takenPosts: 1,
                    successRate: {
                        $round: [
                            { $multiply: [{ $divide: ['$takenPosts', '$totalPosts'] }, 100] },
                            1
                        ]
                    }
                }
            },
            {
                $sort: { totalPosts: -1 }
            },
            {
                $limit: 10
            }
        ]);

        console.log('Restaurant Activity Data:', restaurantActivity); // Debug log
        
        // Also log the raw food posts to debug
        const samplePosts = await FoodPost.find().limit(5);
        console.log('Sample Food Posts:', samplePosts);
        
        const sampleUsers = await User.find({ userType: 'restaurant' }).limit(5);
        console.log('Sample Restaurant Users:', sampleUsers);

        // Get top pickup locations
        const locationStats = await FoodPost.aggregate([
            {
                $group: {
                    _id: '$pickupLocation',
                    count: { $sum: 1 }
                }
            },
            {
                $sort: { count: -1 }
            },
            {
                $limit: 10
            }
        ]);

        // Get daily average posts (last 30 days)
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
        
        const recentPosts = await FoodPost.countDocuments({
            createdAt: { $gte: thirtyDaysAgo }
        });
        const dailyAverage = Math.round((recentPosts / 30) * 10) / 10;

        // Get posts expiring soon (within 24 hours)
        const now = new Date();
        const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
        const expiringSoon = await FoodPost.countDocuments({
            expiryTime: { $gte: now, $lte: tomorrow },
            status: 'available'
        });

        // Get weekly trend data (last 4 weeks)
        const weeklyTrend = [];
        for (let i = 3; i >= 0; i--) {
            const weekStart = new Date();
            weekStart.setDate(weekStart.getDate() - (i * 7));
            const weekEnd = new Date(weekStart.getTime() + 7 * 24 * 60 * 60 * 1000);
            
            const weekPosts = await FoodPost.countDocuments({
                createdAt: { $gte: weekStart, $lt: weekEnd }
            });
            
            weeklyTrend.push({
                label: `Week ${4 - i}`,
                value: weekPosts
            });
        }

        // Get success rate trend (last 4 weeks)
        const successTrend = [];
        for (let i = 3; i >= 0; i--) {
            const weekStart = new Date();
            weekStart.setDate(weekStart.getDate() - (i * 7));
            const weekEnd = new Date(weekStart.getTime() + 7 * 24 * 60 * 60 * 1000);
            
            const weekTotal = await FoodPost.countDocuments({
                createdAt: { $gte: weekStart, $lt: weekEnd }
            });
            
            const weekTaken = await FoodPost.countDocuments({
                createdAt: { $gte: weekStart, $lt: weekEnd },
                status: 'taken'
            });
            
            const weekSuccessRate = weekTotal > 0 ? Math.round((weekTaken / weekTotal) * 100) : 0;
            
            successTrend.push({
                label: `Week ${4 - i}`,
                value: weekSuccessRate
            });
        }

        // Calculate average response time (time between post creation and status change to 'taken')
        const responseTimeData = await FoodPost.aggregate([
            {
                $match: { status: 'taken' }
            },
            {
                $lookup: {
                    from: 'foodposts',
                    let: { postId: '$_id' },
                    pipeline: [
                        {
                            $match: {
                                $expr: { $eq: ['$_id', '$$postId'] }
                            }
                        }
                    ],
                    as: 'originalPost'
                }
            },
            {
                $project: {
                    responseTime: {
                        $divide: [
                            { $subtract: ['$updatedAt', '$createdAt'] },
                            1000 * 60 * 60 // Convert to hours
                        ]
                    }
                }
            }
        ]);

        const avgResponseTime = responseTimeData.length > 0 
            ? Math.round((responseTimeData.reduce((sum, item) => sum + item.responseTime, 0) / responseTimeData.length) * 10) / 10
            : 0;

        // Get active users this month
        const activeUsers = await User.countDocuments({
            createdAt: { $gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1) }
        });

        // Prepare response data
        const analyticsData = {
            totalRestaurants,
            totalNGOs,
            totalPosts,
            successRate,
            topRestaurant: restaurantActivity[0] || null,
            dailyAverage,
            topLocation: locationStats[0] ? { name: locationStats[0]._id, count: locationStats[0].count } : null,
            expiringSoon,
            avgResponseTime,
            completionRate: successRate, // Using success rate as completion rate
            activeUsers,
            topRestaurants: restaurantActivity,
            topLocations: locationStats.map(loc => ({ name: loc._id, count: loc.count })),
            trends: {
                weekly: weeklyTrend,
                success: successTrend
            }
        };

        res.json(analyticsData);
    } catch (error) {
        console.error('Analytics error:', error);
        res.status(500).json({ error: 'Failed to fetch analytics data' });
    }
});

// Get specific analytics by type
router.get('/:type', async (req, res) => {
    try {
        const { type } = req.params;
        
        switch (type) {
            case 'restaurants':
                const restaurantData = await FoodPost.aggregate([
                    {
                        $group: {
                            _id: '$restaurant',
                            totalPosts: { $sum: 1 },
                            takenPosts: {
                                $sum: { $cond: [{ $eq: ['$status', 'taken'] }, 1, 0] }
                            }
                        }
                    },
                    {
                        $lookup: {
                            from: 'users',
                            localField: '_id',
                            foreignField: '_id',
                            as: 'restaurantInfo'
                        }
                    },
                    {
                        $unwind: '$restaurantInfo'
                    },
                    {
                        $match: {
                            'restaurantInfo.userType': 'restaurant'
                        }
                    },
                    {
                        $sort: { totalPosts: -1 }
                    }
                ]);
                res.json(restaurantData);
                break;

            case 'locations':
                const locationData = await FoodPost.aggregate([
                    {
                        $group: {
                            _id: '$pickupLocation',
                            count: { $sum: 1 }
                        }
                    },
                    {
                        $sort: { count: -1 }
                    }
                ]);
                res.json(locationData);
                break;

            case 'trends':
                const trendsData = await getTrendsData();
                res.json(trendsData);
                break;

            default:
                res.status(400).json({ error: 'Invalid analytics type' });
        }
    } catch (error) {
        console.error('Analytics error:', error);
        res.status(500).json({ error: 'Failed to fetch analytics data' });
    }
});

async function getTrendsData() {
    const weeklyTrend = [];
    for (let i = 3; i >= 0; i--) {
        const weekStart = new Date();
        weekStart.setDate(weekStart.getDate() - (i * 7));
        const weekEnd = new Date(weekStart.getTime() + 7 * 24 * 60 * 60 * 1000);
        
        const weekPosts = await FoodPost.countDocuments({
            createdAt: { $gte: weekStart, $lt: weekEnd }
        });
        
        weeklyTrend.push({
            label: `Week ${4 - i}`,
            value: weekPosts
        });
    }

    return { weekly: weeklyTrend };
}

module.exports = router; 