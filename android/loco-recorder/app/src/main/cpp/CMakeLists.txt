# Builds whisper.cpp (speech-to-text that runs on the phone) plus a small JNI bridge.
# The whisper.cpp source is checked out at a pinned tag by the build workflow
# into android/loco-recorder/whisper.cpp (not committed to this repo).
cmake_minimum_required(VERSION 3.22.1)
project(locowhisper C CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_POSITION_INDEPENDENT_CODE ON)

set(WHISPER_DIR "${CMAKE_CURRENT_SOURCE_DIR}/../../../../whisper.cpp" CACHE PATH "whisper.cpp source")
if(NOT EXISTS "${WHISPER_DIR}/CMakeLists.txt")
    message(FATAL_ERROR "whisper.cpp source not found at ${WHISPER_DIR}; the build workflow checks it out")
endif()

set(BUILD_SHARED_LIBS OFF CACHE BOOL "" FORCE)
set(WHISPER_BUILD_TESTS OFF CACHE BOOL "" FORCE)
set(WHISPER_BUILD_EXAMPLES OFF CACHE BOOL "" FORCE)
set(WHISPER_BUILD_SERVER OFF CACHE BOOL "" FORCE)
set(GGML_NATIVE OFF CACHE BOOL "" FORCE)
set(GGML_OPENMP OFF CACHE BOOL "" FORCE)
if(ANDROID_ABI STREQUAL "arm64-v8a")
    # Phones from about 2018 on (ARMv8.2): half-precision and dot-product math.
    set(GGML_CPU_ARM_ARCH "armv8.2-a+fp16+dotprod" CACHE STRING "" FORCE)
endif()

add_subdirectory(${WHISPER_DIR} whisper EXCLUDE_FROM_ALL)

add_library(locowhisper SHARED locowhisper.c)
target_link_libraries(locowhisper PRIVATE whisper)
if(ANDROID)
    target_link_libraries(locowhisper PRIVATE log)
endif()
