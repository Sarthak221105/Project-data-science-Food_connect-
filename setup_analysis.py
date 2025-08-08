#!/usr/bin/env python3
import subprocess
import sys
import importlib

def check_python_version():
    """Check if Python version is compatible"""
    print("Checking Python version...")
    version = sys.version_info
    if version.major < 3 or (version.major == 3 and version.minor < 7):
        print("Python 3.7 or higher is required")
        print(f"   Current version: {version.major}.{version.minor}.{version.micro}")
        return False
    else:
        print(f"Python {version.major}.{version.minor}.{version.micro} is compatible")
        return True

def install_package(package):
    try:
        subprocess.check_call([sys.executable, "-m", "pip", "install", package])
        return True
    except subprocess.CalledProcessError:
        return False

def check_package(package_name):
    try:
        importlib.import_module(package_name)
        return True
    except ImportError:
        return False

def install_dependencies():
    """Install required dependencies"""
    print("Installing dependencies")
    
    required_packages = [
        "pymongo==4.6.1",
        "pandas==2.1.4", 
        "numpy==1.24.3",
        "matplotlib==3.8.2",
        "seaborn==0.13.0",
        "python-dotenv==1.0.0"
    ]
    
    installed_count = 0
    for package in required_packages:
        package_name = package.split('==')[0]
        print(f"   Installing {package}...")
        
        if install_package(package):
            print(f"{package_name} installed successfully")
            installed_count += 1
        else:
            print(f"Failed to install {package_name}")
    
    print(f"\n📊 Installation Summary: {installed_count}/{len(required_packages)} packages installed")
    return installed_count == len(required_packages)

def verify_installation():
    """Verify that all required packages are installed"""
    print("\n🔍 Verifying installation...")
    
    required_modules = [
        "pymongo",
        "pandas", 
        "numpy",
        "matplotlib",
        "seaborn",
        "dotenv"
    ]
    
    all_installed = True
    for module in required_modules:
        if check_package(module):
            print(f"  {module} is available")
        else:
            print(f"   {module} is missing")
            all_installed = False
    
    return all_installed

def test_mongodb_connection():
    print("\n🗄️  Testing MongoDB connection...")
    
    try:
        import pymongo
        client = pymongo.MongoClient("mongodb://localhost:27017", serverSelectionTimeoutMS=5000)
        client.server_info() 
        print("    MongoDB connection successful")
        client.close()
        return True
    except Exception as e:
        print(f"   MongoDB connection failed: {e}")
        print("   Make sure MongoDB is running on localhost:27017")
        return False

def main():
    """Main setup function"""
    print("🚀 Food Donation Platform Data Analysis Setup")
    print("=" * 50)
    
    # Check Python version
    if not check_python_version():
        sys.exit(1)
    
    # Install dependencies
    if not install_dependencies():
        print("\n Some dependencies failed to install")
        print("   Try running: pip install -r requirements.txt")
        sys.exit(1)
    
    # Verify installation
    if not verify_installation():
        print("\n Some required packages are missing")
        sys.exit(1)
    
    # Test MongoDB connection
    mongodb_ok = test_mongodb_connection()
    
    print("\n" + "=" * 50)
    if mongodb_ok:
        print("✅ Setup completed successfully!")
        print("\n🎉 You can now run:")
        print("   python sample_data_generator.py  # Generate sample data")
        print("   python data_analysis.py          # Run the analysis")
    else:
        print("⚠️  Setup completed with warnings")
        print("   MongoDB connection failed - make sure MongoDB is running")
        print("   You can still run the analysis if you have data in your database")
    
    print("\n📚 For more information, see README_Data_Analysis.md")

if __name__ == "__main__":
    main() 