import pymongo
import pandas as pd
import numpy as np
import matplotlib.pyplot as plt
import seaborn as sns
from datetime import datetime
import warnings

warnings.filterwarnings('ignore')

# make plots look nicer
plt.style.use('seaborn-v0_8')
sns.set_palette("husl")


class FoodDonationAnalyzer:
    def __init__(self, mongo_uri="mongodb://localhost:27017"):
        # try connecting to db right away
        try:
            self.client = pymongo.MongoClient(mongo_uri)
            self.db = self.client.get_database()
            print("✅ MongoDB connection established")
        except Exception as e:
            print("❌ Failed to connect to MongoDB:", e)
            self.client = None

    def load_data(self):
        # pull both users + posts into DataFrames
        try:
            self.users_df = pd.DataFrame(list(self.db.users.find({})))
            self.posts_df = pd.DataFrame(list(self.db.foodposts.find({})))
            print(f"Got {len(self.users_df)} users and {len(self.posts_df)} posts from the DB")
            return True
        except Exception as e:
            print("❌ Error while loading data:", e)
            return False

    def most_active_restaurants(self):
        print("\n🍽️ Most active restaurants:\n" + "-"*50)

        activity = (
            self.posts_df.groupby('restaurant')
            .agg(total_posts=('_id', 'count'),
                 taken_posts=('status', lambda x: (x == 'taken').sum()))
            .reset_index()
        )

        # bring in restaurant names/locations
        rest_info = self.users_df[self.users_df['userType'] == 'restaurant'][['_id', 'name', 'location']]
        activity = activity.merge(rest_info, left_on='restaurant', right_on='_id', how='left')
        activity['success_rate'] = (activity['taken_posts'] / activity['total_posts'] * 100).round(1)

        activity = activity.sort_values('total_posts', ascending=False)

        for i, row in activity.head(10).iterrows():
            print(f"{row['name']} — {row['total_posts']} posts, "
                  f"{row['taken_posts']} taken ({row['success_rate']}%), "
                  f"{row['location']}")

        return activity

    def ngo_overview(self):
        print("\n🏥 NGOs overview:\n" + "-"*50)

        ngos = self.users_df[self.users_df['userType'] == 'ngo']
        rests = self.users_df[self.users_df['userType'] == 'restaurant']

        print(f"NGOs registered: {len(ngos)}")
        print(f"Restaurants registered: {len(rests)}")

        print("\nNGOs by location:")
        for loc, count in ngos['location'].value_counts().items():
            print(f"  {loc}: {count}")

    def post_trends(self):
        print("\n📈 Posting trends:\n" + "-"*50)

        self.posts_df['createdAt'] = pd.to_datetime(self.posts_df['createdAt'])
        daily_counts = self.posts_df.groupby(self.posts_df['createdAt'].dt.date).size()

        print(f"From {daily_counts.index.min()} to {daily_counts.index.max()}")
        print(f"Avg per day: {daily_counts.mean():.1f}")
        print(f"Most active: {daily_counts.idxmax()} ({daily_counts.max()} posts)")

        return daily_counts

    def status_breakdown(self):
        print("\n📊 Post status breakdown:\n" + "-"*50)

        counts = self.posts_df['status'].value_counts()
        for status, num in counts.items():
            pct = (num / len(self.posts_df) * 100)
            print(f"{status.capitalize()}: {num} ({pct:.1f}%)")

        return counts

    def top_locations(self):
        print("\n📍 Top pickup locations:\n" + "-"*50)

        locs = self.posts_df['pickupLocation'].value_counts().head(10)
        for loc, num in locs.items():
            print(f"{loc}: {num} posts")
        return locs

    def quantity_notes(self):
        print("\n🍕 Quantity mentions:\n" + "-"*50)

        qty = self.posts_df['quantity'].dropna()
        keywords = ['kg', 'grams', 'pieces', 'boxes', 'packets', 'meals', 'servings', 'person']

        for word in keywords:
            count = qty.str.contains(word, case=False, na=False).sum()
            if count:
                print(f"{word}: {count} posts")

    def expiry_stats(self):
        print("\n⏰ Expiry times:\n" + "-"*50)

        self.posts_df['expiryTime'] = pd.to_datetime(self.posts_df['expiryTime'])
        hours_left = (self.posts_df['expiryTime'] - datetime.now()).dt.total_seconds() / 3600

        print(f"Average: {hours_left.mean():.1f}h, Median: {hours_left.median():.1f}h")
        print(f"Expiring within 24h: {(hours_left <= 24).sum()} posts")

    def make_charts(self):
        print("\n📊 Creating charts...")

        fig, axs = plt.subplots(2, 2, figsize=(15, 12))
        fig.suptitle('Food Donation Platform Analytics', fontsize=16)

        # status pie
        self.posts_df['status'].value_counts().plot.pie(ax=axs[0, 0], autopct='%1.1f%%')
        axs[0, 0].set_ylabel('')
        axs[0, 0].set_title('Post Status')

        # daily line
        daily_counts = self.posts_df.groupby(self.posts_df['createdAt'].dt.date).size().tail(30)
        axs[0, 1].plot(daily_counts.index, daily_counts.values, marker='o')
        axs[0, 1].set_title('Daily Posts (last 30 days)')
        axs[0, 1].tick_params(axis='x', rotation=45)

        # locations bar
        locs = self.posts_df['pickupLocation'].value_counts().head(10)
        axs[1, 0].barh(locs.index, locs.values)
        axs[1, 0].set_title('Top Pickup Locations')

        # user type bar
        self.users_df['userType'].value_counts().plot.bar(ax=axs[1, 1])
        axs[1, 1].set_title('User Type Breakdown')

        plt.tight_layout()
        plt.savefig('food_donation_analytics.png', dpi=300)
        print("✅ Saved as food_donation_analytics.png")

    def summary(self):
        print("\n📋 Quick summary:\n" + "-"*50)

        total_users = len(self.users_df)
        total_posts = len(self.posts_df)
        taken_posts = (self.posts_df['status'] == 'taken').sum()
        success_rate = (taken_posts / total_posts * 100) if total_posts else 0

        print(f"Users: {total_users} | Restaurants: {(self.users_df['userType']=='restaurant').sum()} | NGOs: {(self.users_df['userType']=='ngo').sum()}")
        print(f"Posts: {total_posts} | Taken: {taken_posts} | Success rate: {success_rate:.1f}%")
        print(f"Unique pickup locations: {self.posts_df['pickupLocation'].nunique()}")

    def run(self):
        print("🚀 Running full analysis...\n")

        if not self.load_data():
            return

        self.most_active_restaurants()
        self.ngo_overview()
        self.post_trends()
        self.status_breakdown()
        self.top_locations()
        self.quantity_notes()
        self.expiry_stats()
        self.make_charts()
        self.summary()

        print("\n✅ All done!")


if __name__ == "__main__":
    analyzer = FoodDonationAnalyzer("mongodb://localhost:27017")
    if analyzer.client:
        analyzer.run()
        analyzer.client.close()
        print("\n🔌 MongoDB connection closed")
