#!/bin/bash

# Bottle Inspector - Quick Start Script
# This script helps you set up and run the Bottle Inspector application

echo "======================================"
echo "   Bottle Inspector - Setup Script    "
echo "======================================"
echo ""

# Color codes for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Check prerequisites
check_command() {
    if ! command -v $1 &> /dev/null; then
        echo -e "${RED}✗${NC} $1 is not installed"
        return 1
    else
        echo -e "${GREEN}✓${NC} $1 is installed"
        return 0
    fi
}

echo "Checking prerequisites..."
echo ""

MISSING_DEPS=0
check_command "node" || MISSING_DEPS=1
check_command "npm" || MISSING_DEPS=1
check_command "docker" || DOCKER_MISSING=1
check_command "docker-compose" || DOCKER_COMPOSE_MISSING=1

if [ $MISSING_DEPS -eq 1 ]; then
    echo ""
    echo -e "${YELLOW}Warning:${NC} Some required tools are missing."
    echo "Please install Node.js and npm to continue."
    echo "Visit: https://nodejs.org/"
    exit 1
fi

echo ""
echo "======================================"
echo "   Configuration                      "
echo "======================================"
echo ""

# Check for .env file
if [ ! -f .env ]; then
    echo "Creating .env file from template..."
    cp .env.template .env
    echo -e "${GREEN}✓${NC} .env file created"
    echo ""
    echo -e "${YELLOW}Important:${NC} Please edit the .env file with your AWS credentials:"
    echo "  - AWS_ACCESS_KEY_ID"
    echo "  - AWS_SECRET_ACCESS_KEY"
    echo "  - PROJECT_ARN (your Rekognition Custom Labels project)"
    echo "  - MODEL_VERSION (your trained model version)"
    echo ""
    read -p "Press Enter after you've updated the .env file..."
else
    echo -e "${GREEN}✓${NC} .env file exists"
fi

echo ""
echo "======================================"
echo "   Installation Options               "
echo "======================================"
echo ""
echo "How would you like to run the application?"
echo "1) Local development (Node.js)"
echo "2) Docker containers (recommended for production)"
echo "3) Standalone HTML file (simplest)"
echo ""
read -p "Enter your choice (1-3): " INSTALL_CHOICE

case $INSTALL_CHOICE in
    1)
        echo ""
        echo "Setting up local development environment..."
        echo ""
        
        # Install backend dependencies
        echo "Installing backend dependencies..."
        npm install
        
        echo ""
        echo -e "${GREEN}✓${NC} Backend setup complete"
        echo ""
        echo "To start the application:"
        echo "1. Start the backend server:"
        echo "   ${YELLOW}npm start${NC}"
        echo ""
        echo "2. Open the standalone HTML file in your browser:"
        echo "   ${YELLOW}bottle-inspector-standalone.html${NC}"
        echo ""
        echo "Or create a React app:"
        echo "   ${YELLOW}npx create-react-app bottle-inspector-frontend${NC}"
        echo "   Copy the React component from bottle-inspector-app.jsx"
        ;;
        
    2)
        if [ ! -z "$DOCKER_MISSING" ] || [ ! -z "$DOCKER_COMPOSE_MISSING" ]; then
            echo -e "${RED}Error:${NC} Docker and docker-compose are required for this option."
            echo "Please install Docker: https://docs.docker.com/get-docker/"
            exit 1
        fi
        
        echo ""
        echo "Starting Docker containers..."
        echo ""
        
        # Load environment variables
        export $(cat .env | grep -v '^#' | xargs)
        
        # Build and start containers
        docker-compose up --build -d
        
        echo ""
        echo -e "${GREEN}✓${NC} Docker containers started"
        echo ""
        echo "Application is running at:"
        echo "  Frontend: ${YELLOW}http://localhost${NC}"
        echo "  Backend API: ${YELLOW}http://localhost:3001${NC}"
        echo ""
        echo "To stop the containers:"
        echo "   ${YELLOW}docker-compose down${NC}"
        echo ""
        echo "To view logs:"
        echo "   ${YELLOW}docker-compose logs -f${NC}"
        ;;
        
    3)
        echo ""
        echo "Standalone HTML setup..."
        echo ""
        echo "1. Start the backend server:"
        echo "   ${YELLOW}npm install && npm start${NC}"
        echo ""
        echo "2. Open ${YELLOW}bottle-inspector-standalone.html${NC} in your web browser"
        echo ""
        echo "3. Configure your AWS settings in the Settings panel"
        echo ""
        echo -e "${GREEN}✓${NC} Setup complete"
        ;;
        
    *)
        echo -e "${RED}Invalid choice${NC}"
        exit 1
        ;;
esac

echo ""
echo "======================================"
echo "   AWS Rekognition Setup Checklist    "
echo "======================================"
echo ""
echo "Make sure you have completed these steps in AWS:"
echo ""
echo "□ Created a Rekognition Custom Labels project"
echo "□ Uploaded and labeled training images"
echo "□ Trained your model (bottle_cap, bottle_label detection)"
echo "□ Started the model (costs apply when running)"
echo "□ Noted your Project ARN and Model Version"
echo "□ Created IAM user with Rekognition permissions"
echo "□ Generated AWS Access Key ID and Secret"
echo ""
echo "For detailed instructions, see README.md"
echo ""
echo "======================================"
echo -e "${GREEN}   Setup Complete!${NC}"
echo "======================================